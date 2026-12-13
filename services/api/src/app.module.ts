import { Module } from '@nestjs/common';
import { AdminAuthController } from './auth/admin-auth.controller';
import { AdminGuard } from './auth/admin-auth.guard';
import { AdminAuthService } from './auth/admin-auth.service';
import { BookingsController } from './bookings/bookings.controller';
import { CmsController } from './cms/cms.controller';
import { CmsService } from './cms/cms.service';
import { FramesController } from './frames/frames.controller';
import { FramesService } from './frames/frames.service';
import { HealthController } from './health.controller';
import { LdrController } from './ldr/ldr.controller';
import { LdrService } from './ldr/ldr.service';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { PrismaService } from './prisma/prisma.service';
import { CleanupService } from './sessions/cleanup.service';
import { SessionsController } from './sessions/sessions.controller';
import { SessionsService } from './sessions/sessions.service';
import { StorageController } from './storage/storage.controller';
import { StorageService } from './storage/storage.service';

@Module({
  controllers: [
    HealthController,
    AdminAuthController,
    FramesController,
    CmsController,
    BookingsController,
    SessionsController,
    PaymentsController,
    LdrController,
    StorageController,
  ],
  providers: [
    PrismaService,
    StorageService,
    AdminAuthService,
    AdminGuard,
    FramesService,
    CmsService,
    SessionsService,
    CleanupService,
    PaymentsService,
    LdrService,
  ],
})
export class AppModule {}
