import {
  FRAME_THEMES,
  type FrameSlotCoord,
  type FrameTheme,
} from '@cheezu/image-engine';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ?? '';

const ADMIN_TOKEN_KEY = 'cheezu_admin_token';

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

function adminAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface AdminProfile {
  email: string;
  role: 'ADMIN';
  storageProvider: 'supabase' | 'r2' | 'local';
}

export async function adminLogin(
  email: string,
  password: string
): Promise<{ accessToken: string; email: string; expiresAt: string }> {
  const res = await fetch(`${API_BASE}/api/v1/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    let msg = 'Email atau password admin salah.';
    try {
      const data = (await res.json()) as { message?: string };
      if (data.message) msg = data.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  const result = (await res.json()) as {
    accessToken: string;
    email: string;
    expiresAt: string;
  };
  setAdminToken(result.accessToken);
  return result;
}

export async function fetchAdminMe(): Promise<AdminProfile | null> {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/api/v1/admin/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) {
      clearAdminToken();
      return null;
    }
    return (await res.json()) as AdminProfile;
  } catch {
    return null;
  }
}

export interface AdminTransactionItem {
  id: string;
  sessionId: string;
  orderId: string;
  amount: number;
  purpose:
    | 'FRAME_PREMIUM'
    | 'WATERMARK_REMOVAL'
    | 'KIOSK_SESSION'
    | 'AR_LIVE_PHOTO'
    | 'EXTRA_PRINT';
  paymentStatus: 'PENDING' | 'SETTLEMENT' | 'EXPIRED' | 'CANCELLED';
  paidAt: string | null;
  createdAt: string;
}

export interface AdminDashboardStats {
  activeFrames: number;
  activeStickers: number;
  activeSessions: number;
  totalSessions?: number;
  activeLdrRooms?: number;
  settledTransactions: number;
  pendingTransactions?: number;
  totalRevenueIdr: number;
  revenueByPurpose?: Record<string, number>;
  storageObjectCount?: number;
  storageTotalBytes?: number;
  databaseMode: 'postgresql' | 'memory-fallback';
  storageProvider: 'supabase' | 'r2' | 'local';
  midtransConfigured?: boolean;
  recentTransactions?: AdminTransactionItem[];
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

export interface AdminSessionItem {
  id: string;
  sessionType?: 'STUDIO_ONLINE' | 'KIOSK' | 'WEDDING';
  status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  layoutType: string;
  frameId: string | null;
  watermarkFree: boolean;
  expiresAt: string;
  createdAt: string;
  deviceInfo?: SessionDeviceInfo | null;
  photoAssets: {
    id: string;
    slotIndex: number;
    rawUrl: string;
    composedUrl: string | null;
    hasWatermark: boolean;
  }[];
  transactions: AdminTransactionItem[];
}

export interface AdminLdrRoomItem {
  id: string;
  code: string;
  status: 'WAITING' | 'CONNECTED' | 'COMPLETED' | 'EXPIRED';
  hostLabel: string;
  guestLabel: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface AdminStorageItem {
  key: string;
  sizeBytes: number;
  updatedAt: string;
  url: string;
  category: 'session' | 'frame' | 'sticker' | 'config';
  linkedSessionId: string | null;
  orphan: boolean;
}

export interface EventPackageItem {
  id: string;
  name: string;
  price: number;
  description: string;
  imageUrl?: string | null;
  imageDataUrl?: string;
  points?: string[];
  highlighted?: boolean;
}

export interface PricingConfigData {
  watermarkRemovalPrice: number;
  arLivePhotoPrice: number;
  arUpsellModalEnabled?: boolean;
  kioskSessionPrice: number;
  extraPrintPrice: number;
  adminWhatsapp?: string;
  bookingDpPercent?: number;
  eventPackages: EventPackageItem[];
}

export const DEFAULT_PRICING_CONFIG: PricingConfigData = {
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
};

export async function fetchAdminStats(): Promise<AdminDashboardStats | null> {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/api/v1/admin/stats`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as AdminDashboardStats;
  } catch {
    return null;
  }
}

export async function triggerRetentionCleanup(): Promise<{
  deletedSessions: number;
  deletedFiles: number;
  deletedLdrRooms: number;
}> {
  const res = await fetch(`${API_BASE}/api/v1/admin/cleanup`, {
    method: 'POST',
    headers: { ...adminAuthHeaders() },
  });
  if (!res.ok) throw new Error('Gagal menjalankan cleanup retensi 15 hari');
  return (await res.json()) as {
    deletedSessions: number;
    deletedFiles: number;
    deletedLdrRooms: number;
  };
}

export interface BackendSession {
  id: string;
  layoutType: string;
  frameId: string | null;
  watermarkFree: boolean;
  arVideoUrl?: string | null;
  arEnabled?: boolean;
  arTargetUrl?: string | null;
  expiresAt?: string;
  deviceInfo?: SessionDeviceInfo | null;
  photoAssets?: {
    id: string;
    slotIndex: number;
    rawUrl: string;
    composedUrl: string | null;
    hasWatermark: boolean;
  }[];
}

export interface QrisTransactionResponse {
  id: string;
  sessionId: string;
  orderId: string;
  amount: number;
  purpose:
    | 'FRAME_PREMIUM'
    | 'WATERMARK_REMOVAL'
    | 'KIOSK_SESSION'
    | 'AR_LIVE_PHOTO'
    | 'EXTRA_PRINT';
  paymentStatus: 'PENDING' | 'SETTLEMENT' | 'EXPIRED' | 'CANCELLED';
  qrisPayload: string | null;
  qrisImageUrl: string | null;
  mode?: 'demo' | 'midtrans';
}

export interface CmsStickerAsset {
  id: string;
  name: string;
  category: string;
  imageUrl: string;
}

export interface LandingConfigData {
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

export const DEFAULT_LANDING_CONFIG: LandingConfigData = {
  id: 'default',
  heroTitle: 'Hai, Cheezu! Your Cute Moment Starts Here',
  heroSubtitle: 'Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre.',
  announcementText: 'Studio Online',
  promoEnabled: true,
  promoBadge: 'PROMO SPESIAL',
  promoTitle: 'Gratis Studio Lighting + Pilih Layout Sesukamu!',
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
};

export async function fetchFrames(landingOnly = false): Promise<FrameTheme[]> {
  try {
    const query = landingOnly ? '?landing=true' : '';
    const res = await fetch(`${API_BASE}/api/v1/frames${query}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch frames');
    return (await res.json()) as FrameTheme[];
  } catch {
    return landingOnly ? FRAME_THEMES.filter((f) => f.showOnLanding) : FRAME_THEMES;
  }
}

export async function createCmsFrame(input: {
  name: string;
  category: string;
  layoutType: string;
  slotCount: number;
  canvasWidth: number;
  canvasHeight: number;
  slots: FrameSlotCoord[];
  overlayDataUrl: string;
  isPremium: boolean;
  price: number;
  badgeText: string;
  showOnLanding: boolean;
  allowUserCustom: boolean;
}): Promise<FrameTheme> {
  const res = await fetch(`${API_BASE}/api/v1/frames`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...adminAuthHeaders() },
    body: JSON.stringify(input),
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Gagal menyimpan layout frame ke CMS');
  }
  return (await res.json()) as FrameTheme;
}

export async function updateCmsFrame(
  id: string,
  patch: Partial<FrameTheme>
): Promise<FrameTheme> {
  const res = await fetch(`${API_BASE}/api/v1/frames/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...adminAuthHeaders() },
    body: JSON.stringify(patch),
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal mengupdate frame');
  return (await res.json()) as FrameTheme;
}

export async function deleteCmsFrame(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/frames/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { ...adminAuthHeaders() },
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menghapus frame');
}

export async function fetchCmsStickers(): Promise<CmsStickerAsset[]> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/cms/stickers`, { cache: 'no-store' });
    if (!res.ok) return [];
    return (await res.json()) as CmsStickerAsset[];
  } catch {
    return [];
  }
}

export async function createCmsSticker(input: {
  name: string;
  category: string;
  imageDataUrl: string;
}): Promise<CmsStickerAsset> {
  const res = await fetch(`${API_BASE}/api/v1/cms/stickers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...adminAuthHeaders() },
    body: JSON.stringify(input),
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal mengupload stiker');
  return (await res.json()) as CmsStickerAsset;
}

export async function deleteCmsSticker(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/cms/stickers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { ...adminAuthHeaders() },
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menghapus stiker');
}

export interface BackgroundOption {
  id: string;
  name: string;
  imageUrl: string;
}

export async function fetchCmsBackgrounds(): Promise<BackgroundOption[]> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/cms/backgrounds`, { cache: 'no-store' });
    if (!res.ok) return [];
    return (await res.json()) as BackgroundOption[];
  } catch {
    return [];
  }
}

export async function createCmsBackground(input: {
  name: string;
  imageDataUrl: string;
}): Promise<BackgroundOption> {
  const res = await fetch(`${API_BASE}/api/v1/cms/backgrounds`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...adminAuthHeaders() },
    body: JSON.stringify(input),
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal mengupload background');
  return (await res.json()) as BackgroundOption;
}

export async function deleteCmsBackground(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/cms/backgrounds/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { ...adminAuthHeaders() },
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menghapus background');
}

export async function fetchLandingConfig(): Promise<LandingConfigData> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/cms/landing`, { cache: 'no-store' });
    if (!res.ok) return DEFAULT_LANDING_CONFIG;
    return (await res.json()) as LandingConfigData;
  } catch {
    return DEFAULT_LANDING_CONFIG;
  }
}

export async function updateLandingConfig(
  patch: Partial<Omit<LandingConfigData, 'id'>>
): Promise<LandingConfigData> {
  const res = await fetch(`${API_BASE}/api/v1/cms/landing`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...adminAuthHeaders() },
    body: JSON.stringify(patch),
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menyimpan konfigurasi landing page');
  return (await res.json()) as LandingConfigData;
}

export async function fetchPricingConfig(): Promise<PricingConfigData> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/cms/pricing`, { cache: 'no-store' });
    if (!res.ok) return DEFAULT_PRICING_CONFIG;
    return (await res.json()) as PricingConfigData;
  } catch {
    return DEFAULT_PRICING_CONFIG;
  }
}

export async function updatePricingConfig(
  patch: Partial<PricingConfigData>
): Promise<PricingConfigData> {
  const res = await fetch(`${API_BASE}/api/v1/cms/pricing`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...adminAuthHeaders() },
    body: JSON.stringify(patch),
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menyimpan konfigurasi harga');
  return (await res.json()) as PricingConfigData;
}

export async function fetchAdminSessions(): Promise<{
  sessions: AdminSessionItem[];
  ldrRooms: AdminLdrRoomItem[];
}> {
  const res = await fetch(`${API_BASE}/api/v1/admin/sessions`, {
    headers: { ...adminAuthHeaders() },
    cache: 'no-store',
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal memuat daftar sesi');
  return (await res.json()) as { sessions: AdminSessionItem[]; ldrRooms: AdminLdrRoomItem[] };
}

export async function deleteAdminSession(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/admin/sessions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { ...adminAuthHeaders() },
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menghapus sesi');
}

export async function deleteAdminLdrRoom(code: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/admin/ldr/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: { ...adminAuthHeaders() },
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menghapus LDR room');
}

export async function fetchAdminTransactions(): Promise<AdminTransactionItem[]> {
  const res = await fetch(`${API_BASE}/api/v1/admin/transactions`, {
    headers: { ...adminAuthHeaders() },
    cache: 'no-store',
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal memuat riwayat transaksi');
  return (await res.json()) as AdminTransactionItem[];
}

export async function confirmAdminDemoTransaction(orderId: string): Promise<AdminTransactionItem> {
  const res = await fetch(
    `${API_BASE}/api/v1/admin/transactions/${encodeURIComponent(orderId)}/demo-confirm`,
    {
      method: 'POST',
      headers: { ...adminAuthHeaders() },
    }
  );
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Konfirmasi transaksi demo tidak diizinkan atau gagal');
  return (await res.json()) as AdminTransactionItem;
}

export async function fetchAdminStorage(): Promise<{
  provider: 'supabase' | 'r2' | 'local';
  totalBytes: number;
  items: AdminStorageItem[];
}> {
  const res = await fetch(`${API_BASE}/api/v1/admin/storage`, {
    headers: { ...adminAuthHeaders() },
    cache: 'no-store',
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal memuat daftar storage');
  return (await res.json()) as {
    provider: 'supabase' | 'r2' | 'local';
    totalBytes: number;
    items: AdminStorageItem[];
  };
}

export async function deleteAdminStorageKey(key: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/v1/admin/storage?key=${encodeURIComponent(key)}`,
    {
      method: 'DELETE',
      headers: { ...adminAuthHeaders() },
    }
  );
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw new Error('Gagal menghapus file storage');
}

export async function createBackendSession(
  layoutType: string,
  frameId: string
): Promise<BackendSession> {
  try {
    const screen =
      typeof window !== 'undefined' && window.screen
        ? `${window.screen.width}x${window.screen.height}`
        : undefined;
    const res = await fetch(`${API_BASE}/api/v1/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layoutType, frameId, screen }),
    });
    if (!res.ok) throw new Error('Failed to create session');
    return (await res.json()) as BackendSession;
  } catch {
    return {
      id: `local-${Date.now()}`,
      layoutType,
      frameId,
      watermarkFree: false,
    };
  }
}

export async function fetchBackendSession(sessionId: string): Promise<BackendSession | null> {
  if (!sessionId || sessionId.startsWith('local-')) return null;
  try {
    const res = await fetch(`${API_BASE}/api/v1/sessions/${encodeURIComponent(sessionId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendSession;
  } catch {
    return null;
  }
}

export async function createQrisCharge(params: {
  sessionId: string;
  purpose:
    | 'FRAME_PREMIUM'
    | 'WATERMARK_REMOVAL'
    | 'KIOSK_SESSION'
    | 'AR_LIVE_PHOTO'
    | 'EXTRA_PRINT';
  frameId?: string;
}): Promise<QrisTransactionResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/payments/qris`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error('QRIS charge error');
    return (await res.json()) as QrisTransactionResponse;
  } catch {
    const amount = params.purpose === 'WATERMARK_REMOVAL' ? 5000 : 10000;
    return {
      id: `local-tx-${Date.now()}`,
      sessionId: params.sessionId,
      orderId: `CHZ-LOCAL-${Date.now()}`,
      amount,
      purpose: params.purpose,
      paymentStatus: 'PENDING',
      qrisPayload: null,
      qrisImageUrl: null,
      mode: 'demo',
    };
  }
}

export async function confirmDemoQrisPayment(
  orderId: string
): Promise<{ paymentStatus: string }> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/payments/${encodeURIComponent(orderId)}/demo-confirm`,
      { method: 'POST' }
    );
    if (!res.ok) throw new Error('Confirm failed');
    return (await res.json()) as { paymentStatus: string };
  } catch {
    return { paymentStatus: 'SETTLEMENT' };
  }
}

export async function uploadArVideo(sessionId: string, file: File): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/sessions/${encodeURIComponent(sessionId)}/ar-video`, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function uploadArTarget(sessionId: string, mind: ArrayBuffer): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/sessions/${encodeURIComponent(sessionId)}/ar-target`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: mind,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function uploadComposedPhoto(
  sessionId: string,
  dataUrl: string
): Promise<{ composedUrl: string | null } | null> {
  if (sessionId.startsWith('local-')) return null;
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/sessions/${encodeURIComponent(sessionId)}/photos`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotIndex: 0, dataUrl, isComposed: true }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      asset?: { composedUrl?: string | null; rawUrl?: string | null };
      upload?: { url?: string };
    };
    return {
      composedUrl: data.asset?.composedUrl ?? data.upload?.url ?? data.asset?.rawUrl ?? null,
    };
  } catch {
    // Non-blocking upload for offline/demo resilience
    return null;
  }
}

export async function createBackendLdrRoom(hostLabel?: string): Promise<{ code: string } | null> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/ldr/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostLabel }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { code: string };
  } catch {
    return null;
  }
}

export async function joinBackendLdrRoom(
  code: string,
  guestLabel: string
): Promise<{ code: string; hostLabel: string; guestLabel: string | null } | null> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/ldr/rooms/${encodeURIComponent(code)}/join`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestLabel }),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as { code: string; hostLabel: string; guestLabel: string | null };
  } catch {
    return null;
  }
}


export type BookingStatus = 'BARU' | 'DIKONFIRMASI' | 'DP_LUNAS' | 'SELESAI' | 'DIBATALKAN';

export interface EventBookingItem {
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

export interface CreateEventBookingInput {
  packageId: string;
  customerName: string;
  customerWhatsapp: string;
  eventType: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
  notes?: string;
}

export function normalizeWhatsappDigits(raw: string | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (!digits) return '6281234567890';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildBookingWhatsappUrl(
  adminWhatsapp: string | undefined,
  booking: EventBookingItem
): string {
  const phone = normalizeWhatsappDigits(adminWhatsapp);
  const dpNote =
    booking.dpStatus === 'SETTLEMENT'
      ? `Status DP: LUNAS (${booking.dpOrderId ?? ''})`
      : `Estimasi DP: Rp${booking.dpAmount.toLocaleString('id-ID')}`;
  const lines = [
    `Halo Admin Cheezu, saya ingin konfirmasi booking acara:`,
    `Kode Booking: ${booking.code}`,
    `Paket: ${booking.packageName} (Rp${booking.packagePrice.toLocaleString('id-ID')})`,
    dpNote,
    `Nama Pemesan: ${booking.customerName}`,
    `Jenis Acara: ${booking.eventType}`,
    `Tanggal & Jam: ${booking.eventDate} pukul ${booking.eventTime}`,
    `Lokasi: ${booking.eventLocation}`,
    booking.notes ? `Catatan Frame/Acara: ${booking.notes}` : null,
  ].filter(Boolean);
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export async function createEventBooking(
  input: CreateEventBookingInput
): Promise<{ booking: EventBookingItem; adminWhatsapp: string }> {
  const res = await fetch(`${API_BASE}/api/v1/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as {
    booking?: EventBookingItem;
    adminWhatsapp?: string;
    message?: string;
  };
  if (!res.ok || !data.booking) {
    throw new Error(data.message ?? 'Gagal membuat booking acara');
  }
  return {
    booking: data.booking,
    adminWhatsapp: data.adminWhatsapp ?? '6281234567890',
  };
}

export async function fetchEventBooking(
  code: string
): Promise<{ booking: EventBookingItem; adminWhatsapp: string }> {
  const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(code)}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Kode booking tidak ditemukan');
  return (await res.json()) as { booking: EventBookingItem; adminWhatsapp: string };
}

export async function createBookingDpQris(
  code: string
): Promise<{ booking: EventBookingItem; mode: 'demo' | 'midtrans' }> {
  const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(code)}/qris`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Gagal membuat QRIS DP booking');
  return (await res.json()) as { booking: EventBookingItem; mode: 'demo' | 'midtrans' };
}

export async function confirmDemoBookingDp(code: string): Promise<EventBookingItem> {
  const res = await fetch(
    `${API_BASE}/api/v1/bookings/${encodeURIComponent(code)}/demo-confirm`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error('Gagal verifikasi DP simulasi');
  return (await res.json()) as EventBookingItem;
}

export async function fetchAdminBookings(): Promise<EventBookingItem[]> {
  const token = getAdminToken();
  if (!token) return [];
  const res = await fetch(`${API_BASE}/api/v1/bookings/admin/list`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  return (await res.json()) as EventBookingItem[];
}

export async function updateAdminBooking(
  code: string,
  patch: { status?: BookingStatus; adminNotes?: string }
): Promise<EventBookingItem> {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}/api/v1/bookings/admin/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Gagal memperbarui status booking');
  return (await res.json()) as EventBookingItem;
}

export async function deleteAdminBooking(code: string): Promise<void> {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}/api/v1/bookings/admin/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Gagal menghapus booking');
}


export type TestimonialCategory = 'STUDIO' | 'KIOSK' | 'WEDDING' | 'LDR';

export interface TestimonialItem {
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

export const DEFAULT_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'starter-studio-1',
    name: 'Rani & Bestie',
    category: 'STUDIO',
    quote:
      'Serasa photo box di mall tapi tinggal buka browser. Stiker sama lighting warm ring-nya bikin hasilnya estetik banget!',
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
    quote:
      'Fitur LDR Room-nya juara. Meski beda kota tetap bisa foto 4-cut bareng dalam satu frame strip yang sama.',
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
    quote:
      'Tamu resepsi langsung antre cetak Polaroid dan scan QR galeri acara. Custom frame pernikahannya rapi sesuai undangan.',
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
    quote:
      'Operator booth cekatan, antrean jalan lancar, semua pengunjung puas bawa pulang strip foto kenangan.',
    eventLabel: 'Paket Kiosk Kampus',
    imageUrl: '/samples/sample-3.svg',
    sortOrder: 4,
    isActive: true,
    createdAt: '2026-12-04T10:00:00.000Z',
  },
];

export async function fetchTestimonials(): Promise<TestimonialItem[]> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/cms/testimonials`, { cache: 'no-store' });
    if (!res.ok) return DEFAULT_TESTIMONIALS;
    const data = (await res.json()) as TestimonialItem[];
    return Array.isArray(data) && data.length > 0 ? data : DEFAULT_TESTIMONIALS;
  } catch {
    return DEFAULT_TESTIMONIALS;
  }
}

export async function fetchAdminTestimonials(): Promise<TestimonialItem[]> {
  const token = getAdminToken();
  if (!token) return [];
  const res = await fetch(`${API_BASE}/api/v1/cms/testimonials/admin`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  return (await res.json()) as TestimonialItem[];
}

export async function createCmsTestimonial(input: {
  name: string;
  category: TestimonialCategory;
  quote: string;
  eventLabel?: string;
  imageDataUrl: string;
}): Promise<TestimonialItem> {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}/api/v1/cms/testimonials`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message ?? 'Gagal menyimpan testimoni');
  }
  return (await res.json()) as TestimonialItem;
}

export async function updateCmsTestimonial(
  id: string,
  patch: Partial<{
    name: string;
    category: TestimonialCategory;
    quote: string;
    eventLabel: string;
    isActive: boolean;
    imageDataUrl: string;
  }>
): Promise<TestimonialItem> {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}/api/v1/cms/testimonials/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Gagal memperbarui testimoni');
  return (await res.json()) as TestimonialItem;
}

export async function deleteCmsTestimonial(id: string): Promise<void> {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}/api/v1/cms/testimonials/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Gagal menghapus testimoni');
}


export interface PromoQrisOrderResponse {
  orderId: string;
  amount: number;
  frameIds: string[];
  paymentStatus: 'PENDING' | 'SETTLEMENT' | 'EXPIRED' | 'CANCELLED';
  qrisPayload: string | null;
  qrisImageUrl: string | null;
  mode: 'demo' | 'midtrans';
  free: boolean;
}

export async function createPromoQrisCharge(): Promise<PromoQrisOrderResponse> {
  const res = await fetch(`${API_BASE}/api/v1/payments/promo/qris`, { method: 'POST' });
  if (!res.ok) throw new Error('Gagal membuat QRIS paket promo');
  return (await res.json()) as PromoQrisOrderResponse;
}

export async function confirmDemoPromoPayment(
  orderId: string
): Promise<{ paymentStatus: string; frameIds: string[] }> {
  const res = await fetch(
    `${API_BASE}/api/v1/payments/promo/${encodeURIComponent(orderId)}/demo-confirm`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error('Gagal konfirmasi pembayaran promo');
  return (await res.json()) as { paymentStatus: string; frameIds: string[] };
}
