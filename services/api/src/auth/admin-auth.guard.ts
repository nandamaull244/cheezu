import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminAuthService, type AdminTokenPayload } from './admin-auth.service';

export interface AdminRequest extends Request {
  admin?: AdminTokenPayload;
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly authService: AdminAuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AdminRequest>();
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Akses ditolak. Silakan login admin terlebih dahulu.');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    req.admin = this.authService.verifyToken(token);
    return true;
  }
}
