export interface MemorySlotCoord {
  x: number;
  y: number;
  width: number;
  height: number;
  rotationDeg?: number;
}

export interface MemoryFrame {
  id: string;
  name: string;
  category: string;
  layoutType: string;
  slotCount: number;
  canvasWidth: number;
  canvasHeight: number;
  slots: MemorySlotCoord[] | null;
  isPremium: boolean;
  price: number;
  badgeText: string;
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
}

export interface MemorySticker {
  id: string;
  name: string;
  category: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface MemoryLandingConfig {
  id: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementText: string;
  promoEnabled: boolean;
  promoBadge: string;
  promoTitle: string;
  promoSubtitle: string;
  promoCode: string;
  campaignEnabled: boolean;
  campaignName: string;
  campaignTag: string;
  campaignBadge: string;
  campaignTitle: string;
  campaignSubtitle: string;
  campaignAccentHex: string;
  featuredFrameIds: string[];
}

export interface MemorySession {
  id: string;
  layoutType: string;
  frameId: string | null;
  watermarkFree: boolean;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  expiresAt: string;
  createdAt: string;
  photoAssets: {
    id: string;
    slotIndex: number;
    rawUrl: string;
    composedUrl: string | null;
    hasWatermark: boolean;
  }[];
}

export interface MemoryTransaction {
  id: string;
  sessionId: string;
  orderId: string;
  amount: number;
  purpose: 'FRAME_PREMIUM' | 'WATERMARK_REMOVAL' | 'KIOSK_SESSION' | 'AR_LIVE_PHOTO' | 'EXTRA_PRINT';
  paymentStatus: 'PENDING' | 'SETTLEMENT' | 'EXPIRED' | 'CANCELLED';
  qrisPayload: string | null;
  qrisImageUrl: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface MemoryLdrRoom {
  id: string;
  code: string;
  status: 'WAITING' | 'CONNECTED' | 'COMPLETED' | 'EXPIRED';
  hostLabel: string;
  guestLabel: string | null;
  expiresAt: string;
  createdAt: string;
}

/**
 * In-memory fallback store used only when DATABASE_URL is not configured.
 */
export const memoryStore = {
  sessions: new Map<string, MemorySession>(),
  transactions: new Map<string, MemoryTransaction>(),
  ldrRooms: new Map<string, MemoryLdrRoom>(),
  frames: new Map<string, MemoryFrame>(),
  stickers: new Map<string, MemorySticker>(),
  landingConfig: {
    id: 'default',
    heroTitle: 'Say Cheezu, Jepret, dan Hidupkan Momenmu!',
    heroSubtitle: 'Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre.',
    announcementText: 'Studio Online',
    promoEnabled: true,
    promoBadge: 'PROMO SPESIAL',
    promoTitle: 'Gratis Studio Lighting + Upload Layout Canva Sendiri!',
    promoSubtitle:
      'Foto bareng teman di LDR Room tanpa batas, atau buka semua frame premium mulai Rp5.000 via QRIS.',
    promoCode: 'CHEEZU26',
    campaignEnabled: false,
    campaignName: 'Ramadhan Kareem',
    campaignTag: 'Ramadhan',
    campaignBadge: 'EDISI RAMADHAN',
    campaignTitle: 'Abadikan Momen Bukber & Lebaran di Cheezu!',
    campaignSubtitle:
      'Pakai koleksi frame & stiker spesial Ramadhan edisi terbatas bersama keluarga dan sahabat.',
    campaignAccentHex: '#84A98C',
    featuredFrameIds: ['korea', 'retro', 'minimalis'],
  } as MemoryLandingConfig,
};
