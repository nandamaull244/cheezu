import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { memoryStore, type MemoryLandingConfig } from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

export interface CreateStickerInput {
  name: string;
  category?: string;
  imageDataUrl: string;
}

@Injectable()
export class CmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  async listStickers() {
    if (this.prisma.isConnected) {
      return this.prisma.client.stickerAsset.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      });
    }

    return Array.from(memoryStore.stickers.values())
      .filter((s) => s.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createSticker(input: CreateStickerInput) {
    if (!input.name?.trim()) {
      throw new BadRequestException('Nama stiker wajib diisi');
    }
    if (!input.imageDataUrl?.startsWith('data:image/')) {
      throw new BadRequestException('File stiker harus format gambar (PNG/SVG/WEBP)');
    }

    const id = randomUUID();
    const uploaded = await this.storage.uploadDataUrl(
      `stickers/${id}`,
      input.imageDataUrl
    );

    if (this.prisma.isConnected) {
      return this.prisma.client.stickerAsset.create({
        data: {
          id,
          name: input.name.trim(),
          category: input.category?.trim() || 'Cute',
          imageUrl: uploaded.url,
          isActive: true,
        },
      });
    }

    const sticker = {
      id,
      name: input.name.trim(),
      category: input.category?.trim() || 'Cute',
      imageUrl: uploaded.url,
      isActive: true,
      sortOrder: memoryStore.stickers.size + 1,
      createdAt: new Date().toISOString(),
    };
    memoryStore.stickers.set(id, sticker);
    return sticker;
  }

  async deleteSticker(id: string) {
    if (this.prisma.isConnected) {
      return this.prisma.client.stickerAsset.update({
        where: { id },
        data: { isActive: false },
      });
    }

    const existing = memoryStore.stickers.get(id);
    if (!existing) throw new NotFoundException('Sticker not found');
    existing.isActive = false;
    return existing;
  }

  async getLandingConfig(): Promise<MemoryLandingConfig> {
    if (this.prisma.isConnected) {
      const row = await this.prisma.client.landingConfig.findUnique({
        where: { id: 'default' },
      });
      if (row) {
        return {
          id: row.id,
          heroTitle: row.heroTitle,
          heroSubtitle: row.heroSubtitle,
          announcementText: row.announcementText,
          promoEnabled: row.promoEnabled,
          promoBadge: row.promoBadge,
          promoTitle: row.promoTitle,
          promoSubtitle: row.promoSubtitle,
          promoCode: row.promoCode,
          campaignEnabled: row.campaignEnabled,
          campaignName: row.campaignName,
          campaignTag: row.campaignTag,
          campaignBadge: row.campaignBadge,
          campaignTitle: row.campaignTitle,
          campaignSubtitle: row.campaignSubtitle,
          campaignAccentHex: row.campaignAccentHex,
          featuredFrameIds: Array.isArray(row.featuredFrameIds)
            ? (row.featuredFrameIds as string[])
            : ['korea', 'retro', 'minimalis'],
        };
      }
    }
    return memoryStore.landingConfig;
  }

  async updateLandingConfig(patch: Partial<Omit<MemoryLandingConfig, 'id'>>) {
    if (this.prisma.isConnected) {
      const updated = await this.prisma.client.landingConfig.upsert({
        where: { id: 'default' },
        update: {
          ...(patch.heroTitle !== undefined ? { heroTitle: patch.heroTitle } : {}),
          ...(patch.heroSubtitle !== undefined ? { heroSubtitle: patch.heroSubtitle } : {}),
          ...(patch.announcementText !== undefined ? { announcementText: patch.announcementText } : {}),
          ...(patch.promoEnabled !== undefined ? { promoEnabled: patch.promoEnabled } : {}),
          ...(patch.promoBadge !== undefined ? { promoBadge: patch.promoBadge } : {}),
          ...(patch.promoTitle !== undefined ? { promoTitle: patch.promoTitle } : {}),
          ...(patch.promoSubtitle !== undefined ? { promoSubtitle: patch.promoSubtitle } : {}),
          ...(patch.promoCode !== undefined ? { promoCode: patch.promoCode } : {}),
          ...(patch.campaignEnabled !== undefined ? { campaignEnabled: patch.campaignEnabled } : {}),
          ...(patch.campaignName !== undefined ? { campaignName: patch.campaignName } : {}),
          ...(patch.campaignTag !== undefined ? { campaignTag: patch.campaignTag } : {}),
          ...(patch.campaignBadge !== undefined ? { campaignBadge: patch.campaignBadge } : {}),
          ...(patch.campaignTitle !== undefined ? { campaignTitle: patch.campaignTitle } : {}),
          ...(patch.campaignSubtitle !== undefined ? { campaignSubtitle: patch.campaignSubtitle } : {}),
          ...(patch.campaignAccentHex !== undefined ? { campaignAccentHex: patch.campaignAccentHex } : {}),
          ...(patch.featuredFrameIds !== undefined
            ? { featuredFrameIds: patch.featuredFrameIds as unknown as undefined }
            : {}),
        },
        create: {
          id: 'default',
          heroTitle: patch.heroTitle ?? memoryStore.landingConfig.heroTitle,
          heroSubtitle: patch.heroSubtitle ?? memoryStore.landingConfig.heroSubtitle,
          announcementText: patch.announcementText ?? memoryStore.landingConfig.announcementText,
          promoEnabled: patch.promoEnabled ?? memoryStore.landingConfig.promoEnabled,
          promoBadge: patch.promoBadge ?? memoryStore.landingConfig.promoBadge,
          promoTitle: patch.promoTitle ?? memoryStore.landingConfig.promoTitle,
          promoSubtitle: patch.promoSubtitle ?? memoryStore.landingConfig.promoSubtitle,
          promoCode: patch.promoCode ?? memoryStore.landingConfig.promoCode,
          campaignEnabled: patch.campaignEnabled ?? memoryStore.landingConfig.campaignEnabled,
          campaignName: patch.campaignName ?? memoryStore.landingConfig.campaignName,
          campaignTag: patch.campaignTag ?? memoryStore.landingConfig.campaignTag,
          campaignBadge: patch.campaignBadge ?? memoryStore.landingConfig.campaignBadge,
          campaignTitle: patch.campaignTitle ?? memoryStore.landingConfig.campaignTitle,
          campaignSubtitle: patch.campaignSubtitle ?? memoryStore.landingConfig.campaignSubtitle,
          campaignAccentHex:
            patch.campaignAccentHex ?? memoryStore.landingConfig.campaignAccentHex,
          featuredFrameIds: (patch.featuredFrameIds ??
            memoryStore.landingConfig.featuredFrameIds) as unknown as undefined,
        },
      });
      return updated;
    }

    Object.assign(memoryStore.landingConfig, patch);
    return memoryStore.landingConfig;
  }
}
