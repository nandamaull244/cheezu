import {
  FRAME_THEMES,
  type FrameSlotCoord,
  type FrameTheme,
} from '@cheezu/image-engine';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ?? 'http://localhost:4000';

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

export interface AdminDashboardStats {
  activeFrames: number;
  activeStickers: number;
  activeSessions: number;
  settledTransactions: number;
  totalRevenueIdr: number;
  databaseMode: 'postgresql' | 'memory-fallback';
  storageProvider: 'supabase' | 'r2' | 'local';
}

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
}

export interface QrisTransactionResponse {
  id: string;
  sessionId: string;
  orderId: string;
  amount: number;
  purpose: 'FRAME_PREMIUM' | 'WATERMARK_REMOVAL';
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
  heroTitle: 'Say Cheezu, Jepret, dan Hidupkan Momenmu!',
  heroSubtitle: 'Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre.',
  announcementText: 'Studio Online',
  promoEnabled: true,
  promoBadge: 'PROMO SPESIAL',
  promoTitle: 'Gratis Studio Lighting + Pilih Layout Sesukamu!',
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

export async function createBackendSession(
  layoutType: string,
  frameId: string
): Promise<BackendSession> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layoutType, frameId }),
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

export async function createQrisCharge(params: {
  sessionId: string;
  purpose: 'FRAME_PREMIUM' | 'WATERMARK_REMOVAL';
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

export async function uploadComposedPhoto(
  sessionId: string,
  dataUrl: string
): Promise<void> {
  if (sessionId.startsWith('local-')) return;
  try {
    await fetch(`${API_BASE}/api/v1/sessions/${encodeURIComponent(sessionId)}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slotIndex: 0, dataUrl, isComposed: true }),
    });
  } catch {
    // Non-blocking upload for offline/demo resilience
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
