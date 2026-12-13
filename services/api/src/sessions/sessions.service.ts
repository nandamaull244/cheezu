import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { RETENTION_DAYS } from '@cheezu/storage';
import { randomUUID } from 'node:crypto';
import { memoryStore } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

export interface CreateSessionInput {
  layoutType?: string;
  frameId?: string;
}

export interface UploadSessionPhotoInput {
  slotIndex: number;
  dataUrl: string;
  isComposed?: boolean;
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  async create(input: CreateSessionInput) {
    const layoutType = input.layoutType ?? 'strip-1x4';
    const frameId = input.frameId ?? 'korea';
    const expiresAt = new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000);

    const saveMemory = () => {
      const id = randomUUID();
      const session = {
        id,
        layoutType,
        frameId,
        watermarkFree: false,
        status: 'IN_PROGRESS' as const,
        expiresAt: expiresAt.toISOString(),
        createdAt: new Date().toISOString(),
        photoAssets: [],
      };
      memoryStore.sessions.set(id, session);
      return session;
    };

    return this.prisma.safeQuery(async () => {
      const frame = await this.prisma.client.frameTemplate.findUnique({
        where: { id: frameId },
      });
      return this.prisma.client.session.create({
        data: {
          sessionType: 'STUDIO_ONLINE',
          layoutType,
          frameId: frame ? frame.id : null,
          expiresAt,
        },
        include: { photoAssets: true, transactions: true },
      });
    }, saveMemory);
  }

  async findOne(id: string) {
    const row = await this.prisma.safeQuery(
      () =>
        this.prisma.client.session.findUnique({
          where: { id },
          include: { photoAssets: { orderBy: { slotIndex: 'asc' } }, transactions: true },
        }),
      () => null
    );
    if (row) return row;

    const session = memoryStore.sessions.get(id);
    if (!session) throw new NotFoundException('Session not found');
    return session;
  }

  async updateSession(id: string, data: { layoutType?: string; frameId?: string; status?: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' }) {
    const updateMemory = () => {
      const session = memoryStore.sessions.get(id);
      if (!session) throw new NotFoundException('Session not found');
      if (data.layoutType) session.layoutType = data.layoutType;
      if (data.frameId) session.frameId = data.frameId;
      if (data.status) session.status = data.status;
      return session;
    };

    return this.prisma.safeQuery(
      () =>
        this.prisma.client.session.update({
          where: { id },
          data: {
            ...(data.layoutType ? { layoutType: data.layoutType } : {}),
            ...(data.frameId ? { frameId: data.frameId } : {}),
            ...(data.status ? { status: data.status } : {}),
          },
        }),
      updateMemory
    );
  }

  async uploadPhoto(sessionId: string, input: UploadSessionPhotoInput) {
    if (!input.dataUrl || !input.dataUrl.startsWith('data:image/')) {
      throw new BadRequestException('Invalid image dataUrl');
    }

    const session = await this.findOne(sessionId);
    const kind = input.isComposed ? 'composed' : `slot-${input.slotIndex}`;
    const uploaded = await this.storage.uploadDataUrl(
      `sessions/${sessionId}/${kind}-${Date.now()}`,
      input.dataUrl
    );

    const saveMemoryAsset = () => {
      const memSession = memoryStore.sessions.get(sessionId);
      if (!memSession) throw new NotFoundException('Session not found');
      const asset = {
        id: randomUUID(),
        slotIndex: input.slotIndex,
        rawUrl: uploaded.url,
        composedUrl: input.isComposed ? uploaded.url : null,
        hasWatermark: !memSession.watermarkFree,
      };
      memSession.photoAssets.push(asset);
      return { asset, upload: uploaded };
    };

    return this.prisma.safeQuery(async () => {
      const asset = await this.prisma.client.photoAsset.create({
        data: {
          sessionId,
          slotIndex: input.slotIndex,
          rawUrl: uploaded.url,
          composedUrl: input.isComposed ? uploaded.url : null,
          hasWatermark: !session.watermarkFree,
        },
      });
      return { asset, upload: uploaded };
    }, saveMemoryAsset);
  }
}
