import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { memoryStore } from '../common/memory-store';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { CleanupService } from '../sessions/cleanup.service';
import { SessionsService } from '../sessions/sessions.service';
import { StorageService } from '../storage/storage.service';
import { AdminGuard, type AdminRequest } from './admin-auth.guard';
import { AdminAuthService } from './admin-auth.service';

@Controller('api/v1/admin')
export class AdminAuthController {
  constructor(
    private readonly authService: AdminAuthService,
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
    private readonly cleanup: CleanupService,
    private readonly payments: PaymentsService,
    private readonly sessionsService: SessionsService
  ) {}

  @Post('login')
  login(@Body() body: { email?: string; password?: string }) {
    return this.authService.login(body.email ?? '', body.password ?? '');
  }

  @UseGuards(AdminGuard)
  @Get('me')
  me(@Req() req: AdminRequest) {
    return {
      email: req.admin?.email,
      role: req.admin?.role ?? 'ADMIN',
      storageProvider: this.storage.storageProvider,
    };
  }

  @UseGuards(AdminGuard)
  @Get('stats')
  async stats() {
    const objects = await this.storage.listObjects();
    const storageTotalBytes = objects.reduce((sum, item) => sum + item.sizeBytes, 0);
    const midtransConfigured = Boolean(process.env.MIDTRANS_SERVER_KEY);

    if (this.prisma.isConnected) {
      const [
        activeFrames,
        activeStickers,
        activeSessions,
        totalSessions,
        activeLdrRooms,
        allTxs,
      ] = await Promise.all([
        this.prisma.client.frameTemplate.count({ where: { isActive: true } }),
        this.prisma.client.stickerAsset.count({ where: { isActive: true } }),
        this.prisma.client.session.count({ where: { expiresAt: { gt: new Date() } } }),
        this.prisma.client.session.count(),
        this.prisma.client.ldrRoom.count({ where: { expiresAt: { gt: new Date() } } }),
        this.prisma.client.transaction.findMany({
          orderBy: { createdAt: 'desc' },
          take: 200,
        }),
      ]);

      const settled = allTxs.filter((t) => t.paymentStatus === 'SETTLEMENT');
      const pending = allTxs.filter((t) => t.paymentStatus === 'PENDING');
      const revenueByPurpose = settled.reduce<Record<string, number>>((acc, tx) => {
        acc[tx.purpose] = (acc[tx.purpose] ?? 0) + tx.amount;
        return acc;
      }, {});

      return {
        activeFrames,
        activeStickers,
        activeSessions,
        totalSessions,
        activeLdrRooms,
        settledTransactions: settled.length,
        pendingTransactions: pending.length,
        totalRevenueIdr: settled.reduce((sum, tx) => sum + tx.amount, 0),
        revenueByPurpose,
        storageObjectCount: objects.length,
        storageTotalBytes,
        databaseMode: 'postgresql',
        storageProvider: this.storage.storageProvider,
        midtransConfigured,
        recentTransactions: allTxs.slice(0, 5),
      };
    }

    const memTxs = Array.from(memoryStore.transactions.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const settledMem = memTxs.filter((t) => t.paymentStatus === 'SETTLEMENT');
    const pendingMem = memTxs.filter((t) => t.paymentStatus === 'PENDING');
    const revenueByPurpose = settledMem.reduce<Record<string, number>>((acc, tx) => {
      acc[tx.purpose] = (acc[tx.purpose] ?? 0) + tx.amount;
      return acc;
    }, {});

    return {
      activeFrames: Array.from(memoryStore.frames.values()).filter((f) => f.isActive).length,
      activeStickers: Array.from(memoryStore.stickers.values()).filter((s) => s.isActive).length,
      activeSessions: memoryStore.sessions.size,
      totalSessions: memoryStore.sessions.size,
      activeLdrRooms: memoryStore.ldrRooms.size,
      settledTransactions: settledMem.length,
      pendingTransactions: pendingMem.length,
      totalRevenueIdr: settledMem.reduce((sum, t) => sum + t.amount, 0),
      revenueByPurpose,
      storageObjectCount: objects.length,
      storageTotalBytes,
      databaseMode: 'memory-fallback',
      storageProvider: this.storage.storageProvider,
      midtransConfigured,
      recentTransactions: memTxs.slice(0, 5),
    };
  }

  @UseGuards(AdminGuard)
  @Get('sessions')
  async listSessions() {
    const deviceMap = await this.sessionsService.getDeviceMap();
    if (this.prisma.isConnected) {
      const [sessions, ldrRooms] = await Promise.all([
        this.prisma.client.session.findMany({
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: {
            photoAssets: { orderBy: { slotIndex: 'asc' } },
            transactions: { orderBy: { createdAt: 'desc' } },
          },
        }),
        this.prisma.client.ldrRoom.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
      ]);
      return {
        sessions: sessions.map((s) => ({ ...s, deviceInfo: deviceMap.get(s.id) ?? null })),
        ldrRooms,
      };
    }

    const sessions = Array.from(memoryStore.sessions.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => ({
        ...s,
        sessionType: 'STUDIO_ONLINE' as const,
        deviceInfo: deviceMap.get(s.id) ?? null,
        transactions: Array.from(memoryStore.transactions.values()).filter(
          (t) => t.sessionId === s.id
        ),
      }));
    const ldrRooms = Array.from(memoryStore.ldrRooms.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return { sessions, ldrRooms };
  }

  @UseGuards(AdminGuard)
  @Delete('sessions/:id')
  async deleteSession(@Param('id') id: string) {
    const keys: string[] = [];
    if (this.prisma.isConnected) {
      const existing = await this.prisma.client.session.findUnique({
        where: { id },
        include: { photoAssets: true },
      });
      if (!existing) throw new NotFoundException('Session not found');
      for (const a of existing.photoAssets) {
        const rk = this.storage.extractKeyFromUrl(a.rawUrl);
        if (rk) keys.push(rk);
        if (a.composedUrl) {
          const ck = this.storage.extractKeyFromUrl(a.composedUrl);
          if (ck) keys.push(ck);
        }
      }
      await this.prisma.client.session.delete({ where: { id } });
      await Promise.all([
        this.storage.deleteKeys(keys),
        this.sessionsService.removeDeviceInfo(id),
      ]);
      return { deleted: true, id };
    }

    const mem = memoryStore.sessions.get(id);
    if (!mem) throw new NotFoundException('Session not found');
    for (const a of mem.photoAssets) {
      const rk = this.storage.extractKeyFromUrl(a.rawUrl);
      if (rk) keys.push(rk);
      if (a.composedUrl) {
        const ck = this.storage.extractKeyFromUrl(a.composedUrl);
        if (ck) keys.push(ck);
      }
    }
    memoryStore.sessions.delete(id);
    await Promise.all([
      this.storage.deleteKeys(keys),
      this.sessionsService.removeDeviceInfo(id),
    ]);
    return { deleted: true, id };
  }

  @UseGuards(AdminGuard)
  @Delete('ldr/:code')
  async deleteLdrRoom(@Param('code') code: string) {
    const normalized = code.trim().toUpperCase();
    if (this.prisma.isConnected) {
      await this.prisma.client.ldrRoom.deleteMany({ where: { code: normalized } });
      return { deleted: true, code: normalized };
    }
    memoryStore.ldrRooms.delete(normalized);
    return { deleted: true, code: normalized };
  }

  @UseGuards(AdminGuard)
  @Get('transactions')
  async listTransactions() {
    if (this.prisma.isConnected) {
      return this.prisma.client.transaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 150,
      });
    }
    return Array.from(memoryStore.transactions.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  @UseGuards(AdminGuard)
  @Post('transactions/:orderId/demo-confirm')
  confirmTransactionDemo(@Param('orderId') orderId: string) {
    return this.payments.confirmDemoPayment(orderId);
  }

  @UseGuards(AdminGuard)
  @Get('storage')
  async listStorage() {
    const objects = await this.storage.listObjects();
    const activeSessionIds = new Set<string>();
    if (this.prisma.isConnected) {
      const rows = await this.prisma.client.session.findMany({ select: { id: true } });
      rows.forEach((r) => activeSessionIds.add(r.id));
    } else {
      memoryStore.sessions.forEach((_, id) => activeSessionIds.add(id));
    }

    const items = objects.map((obj) => {
      const category = obj.key.startsWith('sessions/')
        ? 'session'
        : obj.key.startsWith('frames/')
          ? 'frame'
          : obj.key.startsWith('stickers/')
            ? 'sticker'
            : 'config';
      let linkedSessionId: string | null = null;
      let orphan = false;
      if (category === 'session') {
        const parts = obj.key.split('/');
        linkedSessionId = parts[1] ?? null;
        orphan = !linkedSessionId || !activeSessionIds.has(linkedSessionId);
      }
      return {
        ...obj,
        category,
        linkedSessionId,
        orphan,
      };
    });

    return {
      provider: this.storage.storageProvider,
      totalBytes: items.reduce((s, i) => s + i.sizeBytes, 0),
      items,
    };
  }

  @UseGuards(AdminGuard)
  @Delete('storage')
  async deleteStorageObject(@Query('key') key: string) {
    if (!key?.trim()) {
      throw new BadRequestException('key query parameter is required');
    }
    const deleted = await this.storage.deleteKeys([key.trim()]);
    return { deleted, key: key.trim() };
  }

  @UseGuards(AdminGuard)
  @Post('cleanup')
  runCleanup() {
    return this.cleanup.runCleanup();
  }
}
