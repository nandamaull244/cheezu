import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient, prisma as sharedPrisma } from '@cheezu/database';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private prismaClient?: PrismaClient;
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
      this.isConnected = false;
    }
  }

  async onModuleDestroy() {
    if (this.isConnected && this.prismaClient) {
      await this.prismaClient.$disconnect();
    }
  }
}
