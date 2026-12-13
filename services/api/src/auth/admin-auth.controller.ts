import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';
import { AdminGuard, type AdminRequest } from './admin-auth.guard';
import { AdminAuthService } from './admin-auth.service';

@Controller('api/v1/admin')
export class AdminAuthController {
  constructor(
    private readonly authService: AdminAuthService,
    private readonly storage: StorageService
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
}
