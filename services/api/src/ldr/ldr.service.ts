import { Injectable, NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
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
  /** In-memory SSE subscriber registry keyed by uppercase room code -> (peerId -> Response). */
  private readonly roomSubscribers = new Map<string, Map<string, Response>>();
  private readonly roomStyles = new Map<string, Record<string, unknown>>();

  constructor(private readonly prisma: PrismaService) {}

  async createRoom(hostLabel = 'Host') {
    const code = createCode();
    const cleanHost = hostLabel.trim() || 'Host';
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2-hour active room

    const saveMemory = () => {
      const room = {
        id: randomUUID(),
        code,
        status: 'WAITING' as const,
        hostLabel: cleanHost,
        guestLabel: null,
        expiresAt: expiresAt.toISOString(),
        createdAt: new Date().toISOString(),
      };
      memoryStore.ldrRooms.set(code, room);
      return room;
    };

    return this.prisma.safeQuery(
      () =>
        this.prisma.client.ldrRoom.create({
          data: { code, hostLabel: cleanHost, expiresAt },
        }),
      saveMemory
    );
  }

  async getRoom(code: string) {
    const normalized = code.trim().toUpperCase();
    const row = await this.prisma.safeQuery(
      () =>
        this.prisma.client.ldrRoom.findUnique({
          where: { code: normalized },
        }),
      () => null
    );
    if (row) return row;

    const room = memoryStore.ldrRooms.get(normalized);
    if (!room) throw new NotFoundException('LDR room not found');
    return room;
  }

  async joinRoom(code: string, guestLabel: string) {
    const normalized = code.trim().toUpperCase();
    const cleanGuest = guestLabel.trim() || 'Teman';

    const saveMemory = () => {
      let mem = memoryStore.ldrRooms.get(normalized);
      if (!mem) {
        mem = {
          id: randomUUID(),
          code: normalized,
          status: 'CONNECTED',
          hostLabel: 'Host',
          guestLabel: cleanGuest,
          expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString(),
        };
        memoryStore.ldrRooms.set(normalized, mem);
      } else {
        mem.guestLabel = cleanGuest;
        mem.status = 'CONNECTED';
      }
      return mem;
    };

    return this.prisma.safeQuery(async () => {
      const existing = await this.prisma.client.ldrRoom.findUnique({
        where: { code: normalized },
      });
      if (existing) {
        return this.prisma.client.ldrRoom.update({
          where: { code: normalized },
          data: { guestLabel: cleanGuest, status: 'CONNECTED' },
        });
      }
      return saveMemory();
    }, saveMemory);
  }

  subscribe(code: string, peerId: string, res: Response): () => void {
    const normalized = code.trim().toUpperCase();
    let peers = this.roomSubscribers.get(normalized);
    if (!peers) {
      peers = new Map();
      this.roomSubscribers.set(normalized, peers);
    }
    peers.set(peerId, res);

    // Notify any existing peers that this peer connected to the signaling channel
    res.write(`event: ready\ndata: ${JSON.stringify({ code: normalized, peerId })}\n\n`);

    const savedStyle = this.roomStyles.get(normalized);
    if (savedStyle) {
      res.write(`data: ${JSON.stringify(savedStyle)}\n\n`);
    }

    const keepAlive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 15000);

    return () => {
      clearInterval(keepAlive);
      const currentPeers = this.roomSubscribers.get(normalized);
      if (currentPeers && currentPeers.get(peerId) === res) {
        currentPeers.delete(peerId);
        if (currentPeers.size === 0) {
          this.roomSubscribers.delete(normalized);
        }
        this.broadcastSignal(normalized, peerId, {
          type: 'LEAVE',
          participantId: peerId,
        });
      }
    };
  }

  broadcastSignal(code: string, senderPeerId: string, event: Record<string, unknown>) {
    const normalized = code.trim().toUpperCase();
    const envelope = { ...event, _originPeerId: senderPeerId };
    if (event.type === 'ROOM_STYLE') {
      this.roomStyles.set(normalized, envelope);
    }

    const peers = this.roomSubscribers.get(normalized);
    if (!peers || peers.size === 0) {
      return { delivered: 0 };
    }

    const payload = JSON.stringify(envelope);
    let delivered = 0;

    for (const [peerId, targetRes] of peers.entries()) {
      if (peerId === senderPeerId || targetRes.writableEnded) continue;
      targetRes.write(`data: ${payload}\n\n`);
      delivered += 1;
    }

    return { delivered };
  }
}
