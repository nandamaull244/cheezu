import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient, prisma as sharedPrisma } from '@cheezu/database';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private prismaClient?: PrismaClient;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  public isConnected = false;

  get client(): PrismaClient {
    if (!this.prismaClient) {
      this.prismaClient =
        sharedPrisma ??
        new PrismaClient({
          log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
        });
    }
    return this.prismaClient;
  }

  private isTransientDbError(err: unknown): boolean {
    const code = (err as { code?: string })?.code ?? '';
    if (['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(code)) return true;
    const msg = (err as Error)?.message ?? '';
    return /Can't reach database server|ECONNREFUSED|ETIMEDOUT|ECONNRESET|ENETUNREACH|Connection terminated/i.test(
      msg
    );
  }

  private scheduleReconnect() {
    if (this.reconnectTimer || !process.env.DATABASE_URL) return;
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = undefined;
      try {
        await this.client.$connect();
        this.isConnected = true;
        this.logger.log('Reconnected to PostgreSQL via Prisma.');
      } catch {
        // Stay in fallback mode until next trigger
      }
    }, 30_000);
  }

  /** Runs a Prisma operation when connected and gracefully falls back on transient DB network outages. */
  async safeQuery<T, F = T>(op: () => Promise<T>, fallback: () => F | Promise<F>): Promise<T | F> {
    if (!this.isConnected) {
      return fallback();
    }
    try {
      return await op();
    } catch (err) {
      if (this.isTransientDbError(err)) {
        this.isConnected = false;
        this.logger.warn(
          `PostgreSQL unreachable (${(err as { code?: string })?.code ?? 'network'}). Falling back cleanly.`
        );
        this.scheduleReconnect();
        return fallback();
      }
      throw err;
    }
  }

  async onModuleInit() {
    if (!process.env.DATABASE_URL) {
      this.logger.warn(
        'DATABASE_URL not set — running in memory fallback mode. Set DATABASE_URL (Supabase / PostgreSQL) for persistence.'
      );
      return;
    }

    try {
      await this.client.$connect();
      this.isConnected = true;
      this.logger.log('Connected to PostgreSQL via Prisma.');
    } catch (error) {
      this.logger.warn(
        `Could not connect to PostgreSQL (${(error as Error).message}). Using memory fallback.`
      );
      this.scheduleReconnect();
    }
  }

  async onModuleDestroy() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    if (this.prismaClient) {
      await this.prismaClient.$disconnect();
    }
  }
}
