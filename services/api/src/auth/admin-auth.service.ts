import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export interface AdminTokenPayload {
  email: string;
  role: 'ADMIN';
  exp: number;
}

@Injectable()
export class AdminAuthService {
  private get adminEmail(): string {
    return (process.env.ADMIN_EMAIL || 'admin@cheezu.id').trim().toLowerCase();
  }

  private get adminPassword(): string {
    return process.env.ADMIN_PASSWORD || 'cheezu-admin-2026';
  }

  private get jwtSecret(): string {
    return process.env.ADMIN_JWT_SECRET || 'cheezu-dev-admin-secret-change-me';
  }

  private hashText(val: string): Buffer {
    return createHash('sha256').update(val).digest();
  }

  login(email: string, password: string): { accessToken: string; email: string; expiresAt: string } {
    const cleanEmail = (email || '').trim().toLowerCase();
    const emailMatch = timingSafeEqual(
      this.hashText(cleanEmail),
      this.hashText(this.adminEmail)
    );
    const passMatch = timingSafeEqual(
      this.hashText(password || ''),
      this.hashText(this.adminPassword)
    );

    if (!emailMatch || !passMatch) {
      throw new UnauthorizedException('Email atau password admin salah.');
    }

    const exp = Date.now() + 1000 * 60 * 60 * 24; // 24 hours
    const payload: AdminTokenPayload = {
      email: this.adminEmail,
      role: 'ADMIN',
      exp,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = createHmac('sha256', this.jwtSecret).update(encoded).digest('base64url');

    return {
      accessToken: `${encoded}.${sig}`,
      email: this.adminEmail,
      expiresAt: new Date(exp).toISOString(),
    };
  }

  verifyToken(token: string): AdminTokenPayload {
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('Token admin tidak valid.');
    }

    const [encoded, sig] = parts;
    const expectedSig = createHmac('sha256', this.jwtSecret)
      .update(encoded)
      .digest('base64url');

    const sigMatch = timingSafeEqual(this.hashText(sig), this.hashText(expectedSig));
    if (!sigMatch) {
      throw new UnauthorizedException('Signature token admin tidak valid.');
    }

    let payload: AdminTokenPayload;
    try {
      payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8')
      ) as AdminTokenPayload;
    } catch {
      throw new UnauthorizedException('Format payload token admin rusak.');
    }

    if (payload.role !== 'ADMIN' || !payload.exp || payload.exp < Date.now()) {
      throw new UnauthorizedException('Sesi admin sudah kedaluwarsa. Silakan login kembali.');
    }

    return payload;
  }
}
