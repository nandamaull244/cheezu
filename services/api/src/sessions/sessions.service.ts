import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { RETENTION_DAYS } from '@cheezu/storage';
import { randomUUID } from 'node:crypto';
import { memoryStore, type SessionDeviceInfo } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

const SESSION_DEVICES_OBJECT_KEY = 'config/session-devices.json';
const AR_VIDEO_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

function parseDeviceSummary(userAgentRaw = '', screenRaw?: string): SessionDeviceInfo {
  const ua = userAgentRaw.trim();
  const isTablet = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = !isTablet && /Mobile|iPhone|iPod|Android|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const deviceType: SessionDeviceInfo['deviceType'] = isTablet
    ? 'Tablet'
    : isMobile
      ? 'Mobile'
      : 'Desktop';

  let os = 'Lainnya';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua) || /FxiOS\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  const cleanScreen =
    screenRaw && /^\d{2,5}x\d{2,5}$/.test(screenRaw.trim()) ? screenRaw.trim() : null;

  return {
    deviceType,
    os,
    browser,
    screen: cleanScreen,
    label: `${deviceType} · ${os} · ${browser}`,
    userAgent: ua.slice(0, 240),
    createdAt: new Date().toISOString(),
  };
}

export interface CreateSessionInput {
  layoutType?: string;
  frameId?: string;
  screen?: string;
  userAgent?: string;
}

export interface UploadSessionPhotoInput {
  slotIndex: number;
  dataUrl: string;
  isComposed?: boolean;
}

@Injectable()
export class SessionsService {
  private devicesLoaded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  // shortcut: session device info stored in config/session-devices.json via StorageService until Prisma Session column migration
  private async ensureDevicesLoaded(): Promise<void> {
    if (this.devicesLoaded) return;
    this.devicesLoaded = true;
    const raw = await this.storage.readText(SESSION_DEVICES_OBJECT_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, SessionDeviceInfo>;
      if (parsed && typeof parsed === 'object') {
        for (const [sid, info] of Object.entries(parsed)) {
          if (info?.label) memoryStore.sessionDevices.set(sid, info);
        }
      }
    } catch {
      // Ignore malformed device JSON
    }
  }

  private async persistDevices(): Promise<void> {
    const entries = Array.from(memoryStore.sessionDevices.entries()).slice(-300);
    await this.storage.writeText(
      SESSION_DEVICES_OBJECT_KEY,
      JSON.stringify(Object.fromEntries(entries), null, 2)
    );
  }

  async getDeviceMap(): Promise<Map<string, SessionDeviceInfo>> {
    await this.ensureDevicesLoaded();
    return memoryStore.sessionDevices;
  }

  async removeDeviceInfo(sessionId: string): Promise<void> {
    await this.ensureDevicesLoaded();
    if (memoryStore.sessionDevices.delete(sessionId)) {
      await this.persistDevices();
    }
  }

  async create(input: CreateSessionInput) {
    const layoutType = input.layoutType ?? 'strip-1x4';
    const frameId = input.frameId ?? 'korea';
    const expiresAt = new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const deviceInfo = input.userAgent ? parseDeviceSummary(input.userAgent, input.screen) : null;

    const saveMemory = () => {
      const id = randomUUID();
      const session = {
        id,
        layoutType,
        frameId,
        watermarkFree: false,
        arVideoUrl: null,
        arTargetUrl: null,
        arEnabled: false,
        status: 'IN_PROGRESS' as const,
        expiresAt: expiresAt.toISOString(),
        createdAt: new Date().toISOString(),
        photoAssets: [],
      };
      memoryStore.sessions.set(id, session);
      return session;
    };

    const created = await this.prisma.safeQuery(async () => {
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

    if (deviceInfo) {
      await this.ensureDevicesLoaded();
      memoryStore.sessionDevices.set(created.id, deviceInfo);
      void this.persistDevices();
    }

    return { ...created, deviceInfo };
  }

  async findOne(id: string) {
    await this.ensureDevicesLoaded();
    const deviceInfo = memoryStore.sessionDevices.get(id) ?? null;

    const row = await this.prisma.safeQuery(
      () =>
        this.prisma.client.session.findUnique({
          where: { id },
          include: { photoAssets: { orderBy: { slotIndex: 'asc' } }, transactions: true },
        }),
      () => null
    );
    if (row) return { ...row, deviceInfo };

    const session = memoryStore.sessions.get(id);
    if (!session) throw new NotFoundException('Session not found');
    return { ...session, deviceInfo };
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

  async uploadArVideo(sessionId: string, body: unknown, contentType = '') {
    const ext = AR_VIDEO_TYPES[contentType.split(';')[0].trim().toLowerCase()];
    if (!ext || !Buffer.isBuffer(body) || body.length === 0) {
      throw new BadRequestException('Video harus berformat MP4, WebM, atau MOV');
    }
    await this.findOne(sessionId);
    const uploaded = await this.storage.uploadBuffer(
      `sessions/${sessionId}/ar-video-${Date.now()}.${ext}`,
      body,
      contentType.split(';')[0].trim().toLowerCase()
    );
    await this.prisma.safeQuery(
      () =>
        this.prisma.client.session.update({
          where: { id: sessionId },
          data: { arVideoUrl: uploaded.url },
        }),
      () => {
        const mem = memoryStore.sessions.get(sessionId);
        if (mem) mem.arVideoUrl = uploaded.url;
      }
    );
    return { arVideoUrl: uploaded.url };
  }

  /** Stores the compiled MindAR target (.mind) built in the customer's browser; only after the AR add-on is paid. */
  async uploadArTarget(sessionId: string, body: unknown) {
    if (!Buffer.isBuffer(body) || body.length === 0) {
      throw new BadRequestException('File target AR kosong');
    }
    const session = await this.findOne(sessionId);
    if (!session.arEnabled) {
      throw new BadRequestException('Add-on AR belum dibayar');
    }
    const uploaded = await this.storage.uploadBuffer(
      `sessions/${sessionId}/ar-target-${Date.now()}.mind`,
      body,
      'application/octet-stream'
    );
    await this.prisma.safeQuery(
      () =>
        this.prisma.client.session.update({
          where: { id: sessionId },
          data: { arTargetUrl: uploaded.url },
        }),
      () => {
        const mem = memoryStore.sessions.get(sessionId);
        if (mem) mem.arTargetUrl = uploaded.url;
      }
    );
    return { arTargetUrl: uploaded.url };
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

    const saved = await this.prisma.safeQuery(async () => {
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

    if (input.isComposed) {
      await this.updateSession(sessionId, { status: 'COMPLETED' }).catch(() => {});
    }
    return saved;
  }
}
