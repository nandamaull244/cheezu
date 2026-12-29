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
  promoPrice?: number;
  promoFrameIds?: string[];
  campaignEnabled: boolean;
  campaignName: string;
  campaignTag: string;
  campaignBadge: string;
  campaignTitle: string;
  campaignSubtitle: string;
  campaignAccentHex: string;
  featuredFrameIds: string[];
}

export interface EventPackageConfig {
  id: string;
  name: string;
  price: number;
  description: string;
  imageUrl?: string | null;
  points?: string[];
  highlighted?: boolean;
}

export interface MemoryPricingConfig {
  watermarkRemovalPrice: number;
  arLivePhotoPrice: number;
  arUpsellModalEnabled?: boolean;
  kioskSessionPrice: number;
  extraPrintPrice: number;
  adminWhatsapp?: string;
  bookingDpPercent?: number;
  eventPackages: EventPackageConfig[];
}

export type BookingStatus = 'BARU' | 'DIKONFIRMASI' | 'DP_LUNAS' | 'SELESAI' | 'DIBATALKAN';

export interface MemoryEventBooking {
  code: string;
  packageId: string;
  packageName: string;
  packagePrice: number;
  dpAmount: number;
  customerName: string;
  customerWhatsapp: string;
  eventType: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
  notes: string;
  status: BookingStatus;
  dpOrderId: string | null;
  dpStatus: 'NONE' | 'PENDING' | 'SETTLEMENT';
  dpQrisPayload: string | null;
  dpQrisImageUrl: string | null;
  dpMode: 'demo' | 'midtrans' | null;
  dpPaidAt: string | null;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionDeviceInfo {
  deviceType: 'Mobile' | 'Tablet' | 'Desktop';
  os: string;
  browser: string;
  screen: string | null;
  label: string;
  userAgent: string;
  createdAt: string;
}

export interface MemorySession {
  id: string;
  layoutType: string;
  frameId: string | null;
  watermarkFree: boolean;
  arVideoUrl: string | null;
  arTargetUrl: string | null;
  arEnabled: boolean;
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

export type TestimonialCategory = 'STUDIO' | 'KIOSK' | 'WEDDING' | 'LDR';

export interface MemoryPromoOrder {
  orderId: string;
  amount: number;
  frameIds: string[];
  paymentStatus: 'PENDING' | 'SETTLEMENT' | 'EXPIRED' | 'CANCELLED';
  qrisPayload: string | null;
  qrisImageUrl: string | null;
  mode: 'demo' | 'midtrans';
  paidAt: string | null;
  createdAt: string;
}

export interface MemoryTestimonial {
  id: string;
  name: string;
  category: TestimonialCategory;
  quote: string;
  eventLabel: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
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
  backgrounds: new Map<string, Omit<MemorySticker, 'category'>>(),
  bookings: new Map<string, MemoryEventBooking>(),
  testimonials: new Map<string, MemoryTestimonial>(),
  promoOrders: new Map<string, MemoryPromoOrder>(),
  sessionDevices: new Map<string, SessionDeviceInfo>(),
  landingConfig: {
    id: 'default',
    heroTitle: 'Hai, Cheezu! Your Cute Moment Starts Here',
    heroSubtitle: 'Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre.',
    announcementText: 'Studio Online',
    promoEnabled: true,
    promoBadge: 'PROMO SPESIAL',
    promoTitle: 'Gratis Studio Lighting + Upload Layout Canva Sendiri!',
    promoSubtitle:
      'Foto bareng teman di LDR Room tanpa batas, atau buka semua frame premium mulai Rp5.000 via QRIS.',
    promoCode: 'CHEEZU26',
    promoPrice: 10000,
    promoFrameIds: ['pastel', 'wedding'],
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
  pricingConfig: {
    watermarkRemovalPrice: 5000,
    arLivePhotoPrice: 10000,
    arUpsellModalEnabled: true,
    kioskSessionPrice: 25000,
    extraPrintPrice: 10000,
    adminWhatsapp: '6281234567890',
    bookingDpPercent: 50,
    eventPackages: [
      {
        id: 'kiosk-basic',
        name: 'Kiosk Saja',
        price: 240000,
        description: '3 jam sewa kiosk, bingkai standar, galeri digital 15 hari.',
        imageUrl: null,
        points: [
          '3 jam sewa unit kiosk fisik',
          'Bingkai standar acara',
          'Galeri digital aktif 15 hari',
        ],
        highlighted: false,
      },
      {
        id: 'event-standard',
        name: 'Paket Standar',
        price: 480000,
        description: '4 jam, operator, bingkai custom, 20 cetak Polaroid.',
        imageUrl: null,
        points: [
          '4 jam operasional + 1 operator',
          'Bingkai custom sesuai tema acara',
          '20 lembar cetak Polaroid instan',
        ],
        highlighted: true,
      },
      {
        id: 'wedding-full',
        name: 'Paket Lengkap',
        price: 800000,
        description: '5 jam, operator, 40 cetak, galeri privat ZIP, & custom frame.',
        imageUrl: null,
        points: [
          '5 jam operasional + operator standby',
          '40 lembar cetak Polaroid instan',
          'Galeri privat unduh ZIP & custom frame',
        ],
        highlighted: false,
      },
    ],
  } as MemoryPricingConfig,
};
