import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { memoryStore, type MemoryFrame, type MemorySlotCoord } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

export const FALLBACK_FRAMES: MemoryFrame[] = [
  {
    id: 'korea',
    name: 'Aesthetic Korea',
    category: 'Korea',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slots: null,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#FFEEDE',
    innerBgHex: '#FAF6F0',
    textColorHex: '#4A3B32',
    footerLabel: 'cheezu · seoul cafe',
    footerRight: '12.12.26',
    overlayUrl: null,
    showOnLanding: true,
    allowUserCustom: true,
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'retro',
    name: 'Retro',
    category: 'Retro',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slots: null,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#F59E0B',
    innerBgHex: '#FFFDF9',
    textColorHex: '#2A1700',
    footerLabel: 'cheezu · warm film',
    footerRight: '04 CUTS',
    overlayUrl: null,
    showOnLanding: true,
    allowUserCustom: true,
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'minimalis',
    name: 'Minimalis',
    category: 'Minimalis',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slots: null,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#FAF6F0',
    innerBgHex: '#FFFDF9',
    textColorHex: '#4A3B32',
    footerLabel: 'studio.cheezu.id',
    footerRight: 'oat edition',
    overlayUrl: null,
    showOnLanding: true,
    allowUserCustom: true,
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'birthday',
    name: 'Birthday',
    category: 'Birthday',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slots: null,
    isPremium: true,
    price: 5000,
    badgeText: 'Rp5.000',
    frameBgHex: '#FFDDB8',
    innerBgHex: '#FFFDF9',
    textColorHex: '#2A1700',
    footerLabel: 'cheezu · happy day',
    footerRight: 'WISH',
    overlayUrl: null,
    showOnLanding: false,
    allowUserCustom: false,
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 'event',
    name: 'Event',
    category: 'Event',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slots: null,
    isPremium: true,
    price: 10000,
    badgeText: 'Rp10.000',
    frameBgHex: '#FFDAD8',
    innerBgHex: '#FAF6F0',
    textColorHex: '#410006',
    footerLabel: 'cheezu · event',
    footerRight: '2026',
    overlayUrl: null,
    showOnLanding: false,
    allowUserCustom: false,
    sortOrder: 5,
    isActive: true,
  },
  {
    id: 'wedding',
    name: 'Wedding',
    category: 'Wedding',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slots: null,
    isPremium: true,
    price: 20000,
    badgeText: 'Rp20.000',
    frameBgHex: '#D3FBDA',
    innerBgHex: '#FFFDF9',
    textColorHex: '#00210E',
    footerLabel: 'cheezu · forever',
    footerRight: 'LOVE',
    overlayUrl: null,
    showOnLanding: false,
    allowUserCustom: false,
    sortOrder: 6,
    isActive: true,
  },
];

export interface CreateFrameInput {
  id?: string;
  name: string;
  category: string;
  layoutType?: string;
  slotCount?: number;
  canvasWidth?: number;
  canvasHeight?: number;
  slots?: MemorySlotCoord[];
  overlayDataUrl?: string;
  isPremium?: boolean;
  price?: number;
  badgeText?: string;
  frameBgHex?: string;
  innerBgHex?: string;
  textColorHex?: string;
  footerLabel?: string;
  footerRight?: string;
  showOnLanding?: boolean;
  allowUserCustom?: boolean;
}

@Injectable()
export class FramesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {
    if (memoryStore.frames.size === 0) {
      for (const frame of FALLBACK_FRAMES) {
        memoryStore.frames.set(frame.id, { ...frame });
      }
    }
  }

  private mapPrismaRow(row: {
    id: string;
    name: string;
    category: string;
    layoutType: string;
    slotCount: number;
    canvasWidth: number;
    canvasHeight: number;
    slotsJson: unknown;
    isPremium: boolean;
    price: number;
    badgeText: string | null;
    frameBgHex: string;
    innerBgHex: string;
    textColorHex: string;
    footerLabel: string;
    footerRight: string;
    overlayUrl: string | null;
    showOnLanding: boolean;
    allowUserCustom: boolean;
    sortOrder: number;
    isActive: boolean;
  }) {
    return {
      ...row,
      badgeText: row.badgeText ?? (row.price > 0 ? `Rp${row.price.toLocaleString('id-ID')}` : 'FREE'),
      slots: Array.isArray(row.slotsJson) ? (row.slotsJson as MemorySlotCoord[]) : null,
    };
  }

  async findAll(category?: string, landingOnly?: boolean) {
    const fallback = () => {
      let list = Array.from(memoryStore.frames.values()).filter((f) => f.isActive);
      if (category && category !== 'Semua') {
        list = list.filter((f) => f.category === category);
      }
      if (landingOnly) {
        list = list.filter((f) => f.showOnLanding);
      }
      return list.sort((a, b) => a.sortOrder - b.sortOrder);
    };

    const rows = await this.prisma.safeQuery(
      () =>
        this.prisma.client.frameTemplate.findMany({
          where: {
            isActive: true,
            ...(category && category !== 'Semua' ? { category } : {}),
            ...(landingOnly ? { showOnLanding: true } : {}),
          },
          orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }],
        }),
      () => []
    );
    if (rows.length > 0) {
      return rows.map((r) => this.mapPrismaRow(r));
    }
    return fallback();
  }

  async findById(id: string) {
    const row = await this.prisma.safeQuery(
      () => this.prisma.client.frameTemplate.findUnique({ where: { id } }),
      () => null
    );
    if (row && row.isActive) return this.mapPrismaRow(row);
    const mem = memoryStore.frames.get(id);
    if (mem && mem.isActive) return mem;
    return FALLBACK_FRAMES.find((f) => f.id === id) ?? null;
  }

  async create(input: CreateFrameInput) {
    if (!input.name?.trim()) {
      throw new BadRequestException('Nama frame wajib diisi');
    }

    const slug =
      input.id?.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') ||
      `${input.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;

    let overlayUrl: string | null = null;
    if (input.overlayDataUrl) {
      if (!input.overlayDataUrl.startsWith('data:image/')) {
        throw new BadRequestException('Format overlay harus data:image/png');
      }
      const uploaded = await this.storage.uploadDataUrl(
        `frames/${slug}-${Date.now()}`,
        input.overlayDataUrl
      );
      overlayUrl = uploaded.url;
    }

    const price = Number(input.price ?? 0);
    const isPremium = Boolean(input.isPremium) || price > 0;
    const badgeText =
      input.badgeText?.trim() || (price > 0 ? `Rp${price.toLocaleString('id-ID')}` : 'FREE');

    const payload = {
      id: slug,
      name: input.name.trim(),
      category: input.category?.trim() || 'Classic Strips',
      layoutType: input.layoutType || 'strip-1x4',
      slotCount: Number(input.slotCount ?? (input.slots?.length || 4)),
      canvasWidth: Number(input.canvasWidth ?? 600),
      canvasHeight: Number(input.canvasHeight ?? 1800),
      isPremium,
      price,
      badgeText,
      frameBgHex: input.frameBgHex || '#FAF6F0',
      innerBgHex: input.innerBgHex || '#FFFDF9',
      textColorHex: input.textColorHex || '#4A3B32',
      footerLabel: input.footerLabel || 'cheezu · custom',
      footerRight: input.footerRight || '2026',
      overlayUrl,
      showOnLanding: input.showOnLanding ?? true,
      allowUserCustom: input.allowUserCustom ?? false,
      sortOrder: memoryStore.frames.size + 1,
      isActive: true,
    };

    const saveMemory = () => {
      const memFrame: MemoryFrame = {
        ...payload,
        slots: input.slots ?? null,
      };
      memoryStore.frames.set(slug, memFrame);
      return memFrame;
    };

    return this.prisma.safeQuery(async () => {
      const created = await this.prisma.client.frameTemplate.upsert({
        where: { id: slug },
        update: {
          ...payload,
          slotsJson: (input.slots ?? undefined) as unknown as undefined,
        },
        create: {
          ...payload,
          slotsJson: (input.slots ?? undefined) as unknown as undefined,
        },
      });
      return this.mapPrismaRow(created);
    }, saveMemory);
  }

  async update(
    id: string,
    patch: Partial<
      Pick<
        MemoryFrame,
        | 'name'
        | 'category'
        | 'layoutType'
        | 'isPremium'
        | 'price'
        | 'badgeText'
        | 'showOnLanding'
        | 'allowUserCustom'
        | 'slots'
        | 'isActive'
      >
    >
  ) {
    const updateMemory = () => {
      const existing = memoryStore.frames.get(id);
      if (!existing) throw new NotFoundException('Frame not found');
      Object.assign(existing, patch);
      return existing;
    };

    return this.prisma.safeQuery(async () => {
      const updated = await this.prisma.client.frameTemplate.update({
        where: { id },
        data: {
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.category !== undefined ? { category: patch.category } : {}),
          ...(patch.layoutType !== undefined ? { layoutType: patch.layoutType } : {}),
          ...(patch.isPremium !== undefined ? { isPremium: patch.isPremium } : {}),
          ...(patch.price !== undefined ? { price: patch.price } : {}),
          ...(patch.badgeText !== undefined ? { badgeText: patch.badgeText } : {}),
          ...(patch.showOnLanding !== undefined ? { showOnLanding: patch.showOnLanding } : {}),
          ...(patch.allowUserCustom !== undefined ? { allowUserCustom: patch.allowUserCustom } : {}),
          ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
          ...(patch.slots !== undefined
            ? { slotsJson: (patch.slots ?? undefined) as unknown as undefined }
            : {}),
        },
      });
      return this.mapPrismaRow(updated);
    }, updateMemory);
  }

  async remove(id: string) {
    return this.update(id, { isActive: false, showOnLanding: false });
  }
}
