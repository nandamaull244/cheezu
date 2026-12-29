import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  memoryStore,
  type BookingStatus,
  type MemoryEventBooking,
  type MemoryLandingConfig,
  type MemoryPricingConfig,
  type MemoryTestimonial,
  type TestimonialCategory,
} from '../common/memory-store';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

const PRICING_OBJECT_KEY = 'config/pricing.json';
const PROMO_BUNDLE_OBJECT_KEY = 'config/promo-bundle.json';
const BOOKINGS_OBJECT_KEY = 'config/bookings.json';
const TESTIMONIALS_OBJECT_KEY = 'config/testimonials.json';

const STARTER_TESTIMONIALS: MemoryTestimonial[] = [
  {
    id: 'starter-studio-1',
    name: 'Rani & Bestie',
    category: 'STUDIO',
    quote: 'Serasa photo box di mall tapi tinggal buka browser. Stiker sama lighting warm ring-nya bikin hasilnya estetik banget!',
    eventLabel: 'Studio Online 4-Cut',
    imageUrl: '/samples/sample-1.svg',
    sortOrder: 1,
    isActive: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'starter-ldr-2',
    name: 'Dika (Jakarta) & Tia (Jogja)',
    category: 'LDR',
    quote: 'Fitur LDR Room-nya juara. Meski beda kota tetap bisa foto 4-cut bareng dalam satu frame strip yang sama.',
    eventLabel: 'LDR Room · Jakarta-Jogja',
    imageUrl: '/samples/sample-2.svg',
    sortOrder: 2,
    isActive: true,
    createdAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'starter-wedding-3',
    name: 'Nadia & Fajar Wedding',
    category: 'WEDDING',
    quote: 'Tamu resepsi langsung antre cetak Polaroid dan scan QR galeri acara. Custom frame pernikahannya rapi sesuai undangan.',
    eventLabel: 'Paket Wedding · Bandung',
    imageUrl: '/illustrations/cozy-booth.svg',
    sortOrder: 3,
    isActive: true,
    createdAt: '2026-12-03T10:00:00.000Z',
  },
  {
    id: 'starter-kiosk-4',
    name: 'Panitia Festival Kampus',
    category: 'KIOSK',
    quote: 'Operator booth cekatan, antrean jalan lancar, semua pengunjung puas bawa pulang strip foto kenangan.',
    eventLabel: 'Paket Kiosk Kampus',
    imageUrl: '/samples/sample-3.svg',
    sortOrder: 4,
    isActive: true,
    createdAt: '2026-12-04T10:00:00.000Z',
  },
];

export interface CreateTestimonialInput {
  name: string;
  category?: TestimonialCategory;
  quote: string;
  eventLabel?: string;
  imageDataUrl?: string;
  imageUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
}

function normalizeIndoWhatsapp(raw: string | undefined, fallback = '6281234567890'): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (!digits) return fallback;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export interface CreateBookingInput {
  packageId: string;
  customerName: string;
  customerWhatsapp: string;
  eventType?: string;
  eventDate: string;
  eventTime?: string;
  eventLocation: string;
  notes?: string;
}

export interface CreateStickerInput {
  name: string;
  category?: string;
  imageDataUrl: string;
}

export interface CreateBackgroundInput {
  name: string;
  imageDataUrl: string;
}

@Injectable()
export class CmsService {
  private pricingLoaded = false;
  private promoBundleLoaded = false;
  private bookingsLoaded = false;
  private testimonialsLoaded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  async listStickers() {
    return this.prisma.safeQuery(
      () =>
        this.prisma.client.stickerAsset.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        }),
      () =>
        Array.from(memoryStore.stickers.values())
          .filter((s) => s.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder)
    );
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

    const saveMemory = () => {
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
    };

    return this.prisma.safeQuery(
      () =>
        this.prisma.client.stickerAsset.create({
          data: {
            id,
            name: input.name.trim(),
            category: input.category?.trim() || 'Cute',
            imageUrl: uploaded.url,
            isActive: true,
          },
        }),
      saveMemory
    );
  }

  async deleteSticker(id: string) {
    return this.prisma.safeQuery(
      () =>
        this.prisma.client.stickerAsset.update({
          where: { id },
          data: { isActive: false },
        }),
      () => {
        const existing = memoryStore.stickers.get(id);
        if (!existing) throw new NotFoundException('Sticker not found');
        existing.isActive = false;
        return existing;
      }
    );
  }

  async listBackgrounds() {
    return this.prisma.safeQuery(
      () =>
        this.prisma.client.backgroundAsset.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        }),
      () =>
        Array.from(memoryStore.backgrounds.values())
          .filter((b) => b.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder)
    );
  }

  async createBackground(input: CreateBackgroundInput) {
    if (!input.name?.trim()) {
      throw new BadRequestException('Nama background wajib diisi');
    }
    if (!input.imageDataUrl?.startsWith('data:image/')) {
      throw new BadRequestException('File background harus format gambar (JPG/PNG/WEBP)');
    }
    const id = randomUUID();
    const name = input.name.trim();
    const uploaded = await this.storage.uploadDataUrl(`backgrounds/${id}`, input.imageDataUrl);

    return this.prisma.safeQuery(
      () =>
        this.prisma.client.backgroundAsset.create({
          data: { id, name, imageUrl: uploaded.url, isActive: true },
        }),
      () => {
        const bg = {
          id,
          name,
          imageUrl: uploaded.url,
          isActive: true,
          sortOrder: memoryStore.backgrounds.size + 1,
          createdAt: new Date().toISOString(),
        };
        memoryStore.backgrounds.set(id, bg);
        return bg;
      }
    );
  }

  async deleteBackground(id: string) {
    return this.prisma.safeQuery(
      () =>
        this.prisma.client.backgroundAsset.update({
          where: { id },
          data: { isActive: false },
        }),
      () => {
        const existing = memoryStore.backgrounds.get(id);
        if (!existing) throw new NotFoundException('Background not found');
        existing.isActive = false;
        return existing;
      }
    );
  }

  // shortcut: promoPrice & promoFrameIds persisted in config/promo-bundle.json to avoid altering Prisma LandingConfig schema
  private async ensurePromoBundleLoaded(): Promise<{
    promoPrice: number;
    promoFrameIds: string[];
  }> {
    if (!this.promoBundleLoaded) {
      this.promoBundleLoaded = true;
      const raw = await this.storage.readText(PROMO_BUNDLE_OBJECT_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as {
            promoPrice?: number;
            promoFrameIds?: string[];
          };
          if (typeof parsed.promoPrice === 'number' && parsed.promoPrice >= 0) {
            memoryStore.landingConfig.promoPrice = Math.round(parsed.promoPrice);
          }
          if (Array.isArray(parsed.promoFrameIds)) {
            memoryStore.landingConfig.promoFrameIds = parsed.promoFrameIds.filter(Boolean);
          }
        } catch {
          // Ignore malformed persisted promo bundle JSON
        }
      }
    }
    return {
      promoPrice: memoryStore.landingConfig.promoPrice ?? 10000,
      promoFrameIds: memoryStore.landingConfig.promoFrameIds ?? [],
    };
  }

  async getLandingConfig(): Promise<MemoryLandingConfig> {
    const bundle = await this.ensurePromoBundleLoaded();
    const row = await this.prisma.safeQuery(
      () =>
        this.prisma.client.landingConfig.findUnique({
          where: { id: 'default' },
        }),
      () => null
    );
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
        promoPrice: bundle.promoPrice,
        promoFrameIds: bundle.promoFrameIds,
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
    return {
      ...memoryStore.landingConfig,
      promoPrice: bundle.promoPrice,
      promoFrameIds: bundle.promoFrameIds,
    };
  }

  async updateLandingConfig(patch: Partial<Omit<MemoryLandingConfig, 'id'>>) {
    const currentBundle = await this.ensurePromoBundleLoaded();
    const nextPromoPrice =
      patch.promoPrice !== undefined
        ? Math.max(0, Math.round(Number(patch.promoPrice) || 0))
        : currentBundle.promoPrice;
    const nextPromoFrameIds =
      patch.promoFrameIds !== undefined
        ? Array.from(new Set(patch.promoFrameIds.filter(Boolean)))
        : currentBundle.promoFrameIds;

    memoryStore.landingConfig.promoPrice = nextPromoPrice;
    memoryStore.landingConfig.promoFrameIds = nextPromoFrameIds;
    this.promoBundleLoaded = true;
    await this.storage.writeText(
      PROMO_BUNDLE_OBJECT_KEY,
      JSON.stringify(
        { promoPrice: nextPromoPrice, promoFrameIds: nextPromoFrameIds },
        null,
        2
      )
    );

    const saveMemory = () => {
      Object.assign(memoryStore.landingConfig, patch);
      return {
        ...memoryStore.landingConfig,
        promoPrice: nextPromoPrice,
        promoFrameIds: nextPromoFrameIds,
      };
    };

    return this.prisma.safeQuery(async () => {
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
      return {
        ...updated,
        promoPrice: nextPromoPrice,
        promoFrameIds: nextPromoFrameIds,
      };
    }, saveMemory);
  }

  async getPricingConfig(): Promise<MemoryPricingConfig> {
    if (!this.pricingLoaded) {
      this.pricingLoaded = true;
      const raw = await this.storage.readText(PRICING_OBJECT_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<MemoryPricingConfig>;
          const defaultById = new Map(
            memoryStore.pricingConfig.eventPackages.map((p) => [p.id, p])
          );
          const normalizedPackages =
            Array.isArray(parsed.eventPackages) && parsed.eventPackages.length > 0
              ? parsed.eventPackages.map((pkg) => {
                  const fallback = defaultById.get(pkg.id);
                  return {
                    ...pkg,
                    imageUrl: pkg.imageUrl ?? null,
                    points: Array.isArray(pkg.points)
                      ? pkg.points
                      : (fallback?.points ?? (pkg.description ? [pkg.description] : [])),
                  };
                })
              : memoryStore.pricingConfig.eventPackages;
          memoryStore.pricingConfig = {
            ...memoryStore.pricingConfig,
            ...parsed,
            arUpsellModalEnabled:
              typeof parsed.arUpsellModalEnabled === 'boolean'
                ? parsed.arUpsellModalEnabled
                : (memoryStore.pricingConfig.arUpsellModalEnabled ?? true),
            adminWhatsapp: normalizeIndoWhatsapp(
              parsed.adminWhatsapp,
              memoryStore.pricingConfig.adminWhatsapp ?? '6281234567890'
            ),
            bookingDpPercent:
              typeof parsed.bookingDpPercent === 'number' &&
              parsed.bookingDpPercent >= 10 &&
              parsed.bookingDpPercent <= 100
                ? Math.round(parsed.bookingDpPercent)
                : (memoryStore.pricingConfig.bookingDpPercent ?? 50),
            eventPackages: normalizedPackages,
          };
        } catch {
          // Ignore malformed persisted pricing JSON and use defaults
        }
      }
    }
    return memoryStore.pricingConfig;
  }

  async updatePricingConfig(
    patch: Partial<Omit<MemoryPricingConfig, 'eventPackages'>> & {
      eventPackages?: Array<
        MemoryPricingConfig['eventPackages'][number] & { imageDataUrl?: string }
      >;
    }
  ): Promise<MemoryPricingConfig> {
    const current = await this.getPricingConfig();
    const toPrice = (val: unknown, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
    };

    let nextPackages = current.eventPackages;
    if (Array.isArray(patch.eventPackages) && patch.eventPackages.length > 0) {
      nextPackages = await Promise.all(
        patch.eventPackages.map(async (pkg, idx) => {
          const cleanId =
            pkg.id?.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || `pkg-${idx + 1}`;
          let resolvedImageUrl: string | null = pkg.imageUrl ?? null;
          if (pkg.imageDataUrl && pkg.imageDataUrl.startsWith('data:image/')) {
            const uploaded = await this.storage.uploadDataUrl(
              `packages/${cleanId}-${Date.now()}`,
              pkg.imageDataUrl
            );
            resolvedImageUrl = uploaded.url;
          }
          const cleanPoints = Array.isArray(pkg.points)
            ? pkg.points.map((pt) => pt.trim()).filter(Boolean)
            : [];
          const cleanDesc =
            pkg.description?.trim() || cleanPoints.join(' · ') || '';
          return {
            id: cleanId,
            name: pkg.name?.trim() || `Paket ${idx + 1}`,
            price: toPrice(pkg.price, 0),
            description: cleanDesc,
            imageUrl: resolvedImageUrl,
            points: cleanPoints,
            highlighted: Boolean(pkg.highlighted),
          };
        })
      );
    }

    const next: MemoryPricingConfig = {
      watermarkRemovalPrice:
        patch.watermarkRemovalPrice !== undefined
          ? toPrice(patch.watermarkRemovalPrice, current.watermarkRemovalPrice)
          : current.watermarkRemovalPrice,
      arLivePhotoPrice:
        patch.arLivePhotoPrice !== undefined
          ? toPrice(patch.arLivePhotoPrice, current.arLivePhotoPrice)
          : current.arLivePhotoPrice,
      arUpsellModalEnabled:
        patch.arUpsellModalEnabled !== undefined
          ? Boolean(patch.arUpsellModalEnabled)
          : (current.arUpsellModalEnabled ?? true),
      kioskSessionPrice:
        patch.kioskSessionPrice !== undefined
          ? toPrice(patch.kioskSessionPrice, current.kioskSessionPrice)
          : current.kioskSessionPrice,
      extraPrintPrice:
        patch.extraPrintPrice !== undefined
          ? toPrice(patch.extraPrintPrice, current.extraPrintPrice)
          : current.extraPrintPrice,
      adminWhatsapp:
        patch.adminWhatsapp !== undefined
          ? normalizeIndoWhatsapp(patch.adminWhatsapp, current.adminWhatsapp ?? '6281234567890')
          : (current.adminWhatsapp ?? '6281234567890'),
      bookingDpPercent:
        patch.bookingDpPercent !== undefined
          ? Math.min(100, Math.max(10, Math.round(Number(patch.bookingDpPercent) || 50)))
          : (current.bookingDpPercent ?? 50),
      eventPackages: nextPackages,
    };
    memoryStore.pricingConfig = next;
    this.pricingLoaded = true;
    await this.storage.writeText(PRICING_OBJECT_KEY, JSON.stringify(next, null, 2));
    return next;
  }

  // shortcut: event bookings persisted in storage JSON (config/bookings.json) until Prisma EventBooking migration in Kiosk phase
  private async ensureBookingsLoaded(): Promise<void> {
    if (this.bookingsLoaded) return;
    this.bookingsLoaded = true;
    const raw = await this.storage.readText(BOOKINGS_OBJECT_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as MemoryEventBooking[];
      if (Array.isArray(parsed)) {
        memoryStore.bookings.clear();
        for (const item of parsed) {
          if (item?.code) memoryStore.bookings.set(item.code, item);
        }
      }
    } catch {
      // Ignore malformed persisted bookings JSON
    }
  }

  private async persistBookings(): Promise<void> {
    const all = Array.from(memoryStore.bookings.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    await this.storage.writeText(BOOKINGS_OBJECT_KEY, JSON.stringify(all, null, 2));
  }

  async listBookings(): Promise<MemoryEventBooking[]> {
    await this.ensureBookingsLoaded();
    return Array.from(memoryStore.bookings.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getBookingByCode(code: string): Promise<MemoryEventBooking> {
    await this.ensureBookingsLoaded();
    const cleanCode = code.trim().toUpperCase();
    const item = memoryStore.bookings.get(cleanCode);
    if (!item) throw new NotFoundException('Kode booking tidak ditemukan');
    return item;
  }

  async createBooking(input: CreateBookingInput): Promise<MemoryEventBooking> {
    await this.ensureBookingsLoaded();
    const customerName = input.customerName?.trim();
    const customerWhatsapp = normalizeIndoWhatsapp(input.customerWhatsapp, '');
    const eventDate = input.eventDate?.trim();
    const eventLocation = input.eventLocation?.trim();
    if (!customerName || !customerWhatsapp || !eventDate || !eventLocation) {
      throw new BadRequestException(
        'Nama pemesan, nomor WhatsApp, tanggal acara, dan lokasi wajib diisi'
      );
    }

    const pricing = await this.getPricingConfig();
    const pkg =
      pricing.eventPackages.find((p) => p.id === input.packageId) ?? pricing.eventPackages[0];
    if (!pkg) {
      throw new BadRequestException('Paket event tidak ditemukan');
    }

    const dpPercent = pricing.bookingDpPercent ?? 50;
    const dpAmount = Math.max(10000, Math.round((pkg.price * dpPercent) / 100));
    const code = `BK-${Date.now().toString(36).slice(-4).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const now = new Date().toISOString();

    const booking: MemoryEventBooking = {
      code,
      packageId: pkg.id,
      packageName: pkg.name,
      packagePrice: pkg.price,
      dpAmount,
      customerName,
      customerWhatsapp,
      eventType: input.eventType?.trim() || 'Wedding / Event',
      eventDate,
      eventTime: input.eventTime?.trim() || '10:00',
      eventLocation,
      notes: input.notes?.trim() || '',
      status: 'BARU',
      dpOrderId: null,
      dpStatus: 'NONE',
      dpQrisPayload: null,
      dpQrisImageUrl: null,
      dpMode: null,
      dpPaidAt: null,
      adminNotes: '',
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.bookings.set(code, booking);
    await this.persistBookings();
    return booking;
  }

  async updateBooking(
    code: string,
    patch: Partial<
      Pick<
        MemoryEventBooking,
        | 'status'
        | 'adminNotes'
        | 'dpOrderId'
        | 'dpStatus'
        | 'dpQrisPayload'
        | 'dpQrisImageUrl'
        | 'dpMode'
        | 'dpPaidAt'
      >
    >
  ): Promise<MemoryEventBooking> {
    const existing = await this.getBookingByCode(code);
    const allowedStatuses: BookingStatus[] = [
      'BARU',
      'DIKONFIRMASI',
      'DP_LUNAS',
      'SELESAI',
      'DIBATALKAN',
    ];
    const nextStatus =
      patch.status && allowedStatuses.includes(patch.status) ? patch.status : existing.status;

    const updated: MemoryEventBooking = {
      ...existing,
      ...patch,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    memoryStore.bookings.set(existing.code, updated);
    await this.persistBookings();
    return updated;
  }

  async settleBookingByOrderId(orderId: string): Promise<MemoryEventBooking | null> {
    await this.ensureBookingsLoaded();
    for (const item of memoryStore.bookings.values()) {
      if (item.dpOrderId === orderId) {
        return this.updateBooking(item.code, {
          dpStatus: 'SETTLEMENT',
          dpPaidAt: new Date().toISOString(),
          status: item.status === 'BARU' || item.status === 'DIKONFIRMASI' ? 'DP_LUNAS' : item.status,
        });
      }
    }
    return null;
  }

  async deleteBooking(code: string): Promise<{ deleted: true; code: string }> {
    const existing = await this.getBookingByCode(code);
    memoryStore.bookings.delete(existing.code);
    await this.persistBookings();
    return { deleted: true, code: existing.code };
  }

  // shortcut: testimonials & user gallery persisted in config/testimonials.json via StorageService
  private async ensureTestimonialsLoaded(): Promise<void> {
    if (this.testimonialsLoaded) return;
    this.testimonialsLoaded = true;
    const raw = await this.storage.readText(TESTIMONIALS_OBJECT_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as MemoryTestimonial[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryStore.testimonials.clear();
          for (const item of parsed) {
            if (item?.id) memoryStore.testimonials.set(item.id, item);
          }
          return;
        }
      } catch {
        // Fall through to starter gallery items
      }
    }
    if (memoryStore.testimonials.size === 0) {
      for (const starter of STARTER_TESTIMONIALS) {
        memoryStore.testimonials.set(starter.id, starter);
      }
    }
  }

  private async persistTestimonials(): Promise<void> {
    const list = Array.from(memoryStore.testimonials.values()).sort(
      (a, b) => a.sortOrder - b.sortOrder || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    await this.storage.writeText(TESTIMONIALS_OBJECT_KEY, JSON.stringify(list, null, 2));
  }

  async listTestimonials(includeInactive = false): Promise<MemoryTestimonial[]> {
    await this.ensureTestimonialsLoaded();
    return Array.from(memoryStore.testimonials.values())
      .filter((t) => (includeInactive ? true : t.isActive))
      .sort(
        (a, b) => a.sortOrder - b.sortOrder || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  async createTestimonial(input: CreateTestimonialInput): Promise<MemoryTestimonial> {
    await this.ensureTestimonialsLoaded();
    const name = input.name?.trim();
    const quote = input.quote?.trim();
    if (!name || !quote) {
      throw new BadRequestException('Nama pengguna dan kata-kata testimoni wajib diisi');
    }

    const id = `tst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    let resolvedUrl = input.imageUrl?.trim() || '';
    if (input.imageDataUrl && input.imageDataUrl.startsWith('data:image/')) {
      const uploaded = await this.storage.uploadDataUrl(`testimonials/${id}`, input.imageDataUrl);
      resolvedUrl = uploaded.url;
    }
    if (!resolvedUrl) {
      throw new BadRequestException('Foto dokumentasi wajib diunggah');
    }

    const allowedCategories: TestimonialCategory[] = ['STUDIO', 'KIOSK', 'WEDDING', 'LDR'];
    const category =
      input.category && allowedCategories.includes(input.category) ? input.category : 'STUDIO';

    const item: MemoryTestimonial = {
      id,
      name,
      category,
      quote,
      eventLabel: input.eventLabel?.trim() || (category === 'WEDDING' ? 'Paket Wedding' : category),
      imageUrl: resolvedUrl,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : memoryStore.testimonials.size + 1,
      isActive: input.isActive ?? true,
      createdAt: new Date().toISOString(),
    };

    memoryStore.testimonials.set(id, item);
    await this.persistTestimonials();
    return item;
  }

  async updateTestimonial(
    id: string,
    patch: Partial<CreateTestimonialInput>
  ): Promise<MemoryTestimonial> {
    await this.ensureTestimonialsLoaded();
    const existing = memoryStore.testimonials.get(id);
    if (!existing) throw new NotFoundException('Data testimoni tidak ditemukan');

    let nextUrl = existing.imageUrl;
    if (patch.imageDataUrl && patch.imageDataUrl.startsWith('data:image/')) {
      const uploaded = await this.storage.uploadDataUrl(
        `testimonials/${id}-${Date.now()}`,
        patch.imageDataUrl
      );
      nextUrl = uploaded.url;
    } else if (patch.imageUrl?.trim()) {
      nextUrl = patch.imageUrl.trim();
    }

    const allowedCategories: TestimonialCategory[] = ['STUDIO', 'KIOSK', 'WEDDING', 'LDR'];
    const nextCategory =
      patch.category && allowedCategories.includes(patch.category)
        ? patch.category
        : existing.category;

    const updated: MemoryTestimonial = {
      ...existing,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      category: nextCategory,
      quote: patch.quote !== undefined ? patch.quote.trim() || existing.quote : existing.quote,
      eventLabel:
        patch.eventLabel !== undefined ? patch.eventLabel.trim() : existing.eventLabel,
      imageUrl: nextUrl,
      isActive: patch.isActive !== undefined ? Boolean(patch.isActive) : existing.isActive,
      sortOrder:
        typeof patch.sortOrder === 'number' ? patch.sortOrder : existing.sortOrder,
    };

    memoryStore.testimonials.set(id, updated);
    await this.persistTestimonials();
    return updated;
  }

  async deleteTestimonial(id: string): Promise<{ deleted: true; id: string }> {
    await this.ensureTestimonialsLoaded();
    if (!memoryStore.testimonials.has(id)) {
      throw new NotFoundException('Data testimoni tidak ditemukan');
    }
    memoryStore.testimonials.delete(id);
    await this.persistTestimonials();
    return { deleted: true, id };
  }
}
