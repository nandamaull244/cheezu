import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { memoryStore } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `CZ-${suffix}`;
}

@Injectable()
export class LdrService {
  constructor(private readonly prisma: PrismaService) {}

  async createRoom(hostLabel = 'Dimas - Cianjur') {
    const code = createCode();
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2-hour active room

    if (this.prisma.isConnected) {
      return this.prisma.client.ldrRoom.create({
        data: { code, hostLabel, expiresAt },
      });
    }

    const room = {
      id: randomUUID(),
      code,
      status: 'WAITING' as const,
      hostLabel,
      guestLabel: null,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    };
    memoryStore.ldrRooms.set(code, room);
    return room;
  }

  async getRoom(code: string) {
    const normalized = code.trim().toUpperCase();
    if (this.prisma.isConnected) {
      const room = await this.prisma.client.ldrRoom.findUnique({
        where: { code: normalized },
      });
      if (!room) throw new NotFoundException('LDR room not found');
      return room;
    }

    const room = memoryStore.ldrRooms.get(normalized);
    if (!room) throw new NotFoundException('LDR room not found');
    return room;
  }
}
