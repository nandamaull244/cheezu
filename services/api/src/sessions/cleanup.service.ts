import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { memoryStore } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

export interface CleanupReport {
  deletedSessions: number;
  deletedFiles: number;
  deletedLdrRooms: number;
  timestamp: string;
}

@Injectable()
export class CleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CleanupService.name);
  private intervalRef?: NodeJS.Timeout;
  private bootTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  onModuleInit() {
    // Run non-blocking cleanup 15s after boot and then every 6 hours
    this.bootTimer = setTimeout(() => {
      void this.runCleanup().catch((err) =>
        this.logger.warn(`Scheduled cleanup error: ${(err as Error).message}`)
      );
    }, 15_000);

    this.intervalRef = setInterval(() => {
      void this.runCleanup().catch((err) =>
        this.logger.warn(`Periodic cleanup error: ${(err as Error).message}`)
      );
    }, 6 * 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.bootTimer) clearTimeout(this.bootTimer);
    if (this.intervalRef) clearInterval(this.intervalRef);
  }

  /**
   * Removes expired sessions (>15 days) & expired LDR rooms along with their stored photo assets.
   */
  async runCleanup(): Promise<CleanupReport> {
    const now = new Date();
    const keysToDelete: string[] = [];
    let deletedSessions = 0;
    let deletedLdrRooms = 0;

    if (this.prisma.isConnected) {
      const expiredSessions = await this.prisma.client.session.findMany({
        where: { expiresAt: { lt: now } },
        include: { photoAssets: true },
      });

      for (const s of expiredSessions) {
        for (const asset of s.photoAssets) {
          const rawKey = this.storage.extractKeyFromUrl(asset.rawUrl);
          if (rawKey) keysToDelete.push(rawKey);
          if (asset.composedUrl) {
            const compKey = this.storage.extractKeyFromUrl(asset.composedUrl);
            if (compKey) keysToDelete.push(compKey);
          }
        }
      }

      if (expiredSessions.length > 0) {
        const res = await this.prisma.client.session.deleteMany({
          where: { id: { in: expiredSessions.map((s) => s.id) } },
        });
        deletedSessions += res.count;
      }

      const ldrRes = await this.prisma.client.ldrRoom.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      deletedLdrRooms += ldrRes.count;
    } else {
      for (const [id, session] of memoryStore.sessions.entries()) {
        if (new Date(session.expiresAt) < now) {
          for (const asset of session.photoAssets) {
            const rawKey = this.storage.extractKeyFromUrl(asset.rawUrl);
            if (rawKey) keysToDelete.push(rawKey);
            if (asset.composedUrl) {
              const compKey = this.storage.extractKeyFromUrl(asset.composedUrl);
              if (compKey) keysToDelete.push(compKey);
            }
          }
          memoryStore.sessions.delete(id);
          deletedSessions += 1;
        }
      }

      for (const [code, room] of memoryStore.ldrRooms.entries()) {
        if (new Date(room.expiresAt) < now) {
          memoryStore.ldrRooms.delete(code);
          deletedLdrRooms += 1;
        }
      }
    }

    const deletedFiles = await this.storage.deleteKeys(keysToDelete);

    if (deletedSessions > 0 || deletedFiles > 0 || deletedLdrRooms > 0) {
      this.logger.log(
        `Retention cleanup completed: ${deletedSessions} sessions, ${deletedFiles} files, ${deletedLdrRooms} LDR rooms removed.`
      );
    }

    return {
      deletedSessions,
      deletedFiles,
      deletedLdrRooms,
      timestamp: now.toISOString(),
    };
  }
}
