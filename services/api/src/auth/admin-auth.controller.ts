import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { memoryStore } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { CleanupService } from '../sessions/cleanup.service';
import { StorageService } from '../storage/storage.service';
import { AdminGuard, type AdminRequest } from './admin-auth.guard';
import { AdminAuthService } from './admin-auth.service';

@Controller('api/v1/admin')
export class AdminAuthController {
  constructor(
    private readonly authService: AdminAuthService,
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
    private readonly cleanup: CleanupService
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
    if (this.prisma.isConnected) {
      const [activeFrames, activeStickers, activeSessions, settledTxs] = await Promise.all([
        this.prisma.client.frameTemplate.count({ where: { isActive: true } }),
        this.prisma.client.stickerAsset.count({ where: { isActive: true } }),
        this.prisma.client.session.count({ where: { expiresAt: { gt: new Date() } } }),
        this.prisma.client.transaction.findMany({
          where: { paymentStatus: 'SETTLEMENT' },
          select: { amount: true },
        }),
      ]);
      const totalRevenueIdr = settledTxs.reduce((sum, tx) => sum + tx.amount, 0);
      return {
        activeFrames,
        activeStickers,
        activeSessions,
        settledTransactions: settledTxs.length,
        totalRevenueIdr,
        databaseMode: 'postgresql',
        storageProvider: this.storage.storageProvider,
      };
    }

    const settledMem = Array.from(memoryStore.transactions.values()).filter(
      (t) => t.paymentStatus === 'SETTLEMENT'
    );
    return {
      activeFrames: Array.from(memoryStore.frames.values()).filter((f) => f.isActive).length,
      activeStickers: Array.from(memoryStore.stickers.values()).filter((s) => s.isActive).length,
      activeSessions: memoryStore.sessions.size,
      settledTransactions: settledMem.length,
      totalRevenueIdr: settledMem.reduce((sum, t) => sum + t.amount, 0),
      databaseMode: 'memory-fallback',
      storageProvider: this.storage.storageProvider,
    };
  }

  @UseGuards(AdminGuard)
  @Post('cleanup')
  runCleanup() {
    return this.cleanup.runCleanup();
  }
}
