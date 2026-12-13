import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { StorageService } from './storage/storage.service';

@Controller('api/v1/health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  @Get()
  check() {
    return {
      status: 'ok',
      service: 'cheezu-api',
      database: this.prisma.isConnected ? 'postgresql' : 'memory-fallback',
      storage: this.storage.storageProvider === 'local' ? 'local-fallback' : this.storage.storageProvider,
      midtrans: process.env.MIDTRANS_SERVER_KEY ? 'configured' : 'demo-mode',
      timestamp: new Date().toISOString(),
    };
  }
}
