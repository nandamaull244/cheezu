'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  detectTransparentSlotsFromPng,
  getDefaultSlotsForLayout,
  type FrameSlotCoord,
  type FrameTheme,
  type LayoutType,
} from '@cheezu/image-engine';
import { STICKER_DEFINITIONS, StickerSvg } from '@cheezu/ui-kit';
import { FramePreviewCard } from '@/components/FramePreviewCard';
import { VisualSlotCropper } from '@/components/VisualSlotCropper';
import {
  adminLogin,
  clearAdminToken,
  createCmsFrame,
  createCmsSticker,
  DEFAULT_LANDING_CONFIG,
  deleteCmsFrame,
  deleteCmsSticker,
  fetchAdminMe,
  fetchAdminStats,
  fetchCmsStickers,
  fetchLandingConfig,
  triggerRetentionCleanup,
  updateCmsFrame,
  updateLandingConfig,
  type AdminDashboardStats,
  type AdminProfile,
  type CmsStickerAsset,
  type LandingConfigData,
} from '@/lib/api';
import { useStudio } from '@/context/StudioContext';

type AdminTab = 'frames' | 'stickers' | 'landing';

export default function CmsAdminPage() {
  const { framesCatalog, refreshFrames } = useStudio();
  const [authChecking, setAuthChecking] = useState(true);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loginEmail, setLoginEmail] = useState('admin@cheezu.id');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('frames');
  const [toast, setToast] = useState<string | null>(null);

  // --- Tab 1: Frame / Canva PNG Uploader ---
  const [frameName, setFrameName] = useState('');
  const [frameCategory, setFrameCategory] = useState('Classic Strips');
  const [frameLayoutType, setFrameLayoutType] = useState<LayoutType>('strip-1x4');
  const [framePrice, setFramePrice] = useState(0);
  const [frameBadge, setFrameBadge] = useState('NEW LAYOUT');
  const [showOnLanding, setShowOnLanding] = useState(true);
  const [allowUserCustom, setAllowUserCustom] = useState(false);

  const [overlayDataUrl, setOverlayDataUrl] = useState<string | null>(null);
  const [canvasDims, setCanvasDims] = useState({ width: 600, height: 1800 });
  const [slots, setSlots] = useState<FrameSlotCoord[]>(getDefaultSlotsForLayout('strip-1x4'));
  const [selectedSlotIdx, setSelectedSlotIdx] = useState(0);
  const [savingFrame, setSavingFrame] = useState(false);

  // --- Tab 2: Sticker Assets ---
  const [stickers, setStickers] = useState<CmsStickerAsset[]>([]);
  const [stickerName, setStickerName] = useState('');
  const [stickerCategory, setStickerCategory] = useState('Cute');
  const [stickerDataUrl, setStickerDataUrl] = useState<string | null>(null);
  const [stickerDragOver, setStickerDragOver] = useState(false);
  const [savingSticker, setSavingSticker] = useState(false);

  // --- Tab 3: Landing Config ---
  const [landingConfig, setLandingConfig] = useState<LandingConfigData>(DEFAULT_LANDING_CONFIG);
  const [savingLanding, setSavingLanding] = useState(false);

  // --- Studio Stats & 15-day Retention Cleanup ---
  const [adminStats, setAdminStats] = useState<AdminDashboardStats | null>(null);
  const [cleaningUp, setCleaningUp] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    void (async () => {
      const profile = await fetchAdminMe();
      setAdminProfile(profile);
      setAuthChecking(false);
    })();
  }, []);

  useEffect(() => {
    if (!adminProfile) return;
    void fetchCmsStickers().then(setStickers);
    void fetchLandingConfig().then(setLandingConfig);
    void fetchAdminStats().then(setAdminStats);
  }, [adminProfile]);

  const handleManualCleanup = async () => {
    setCleaningUp(true);
    try {
      const report = await triggerRetentionCleanup();
      const updated = await fetchAdminStats();
      if (updated) setAdminStats(updated);
      notify(
        `Cleanup selesai: ${report.deletedSessions} sesi, ${report.deletedFiles} file, ${report.deletedLdrRooms} room dihapus.`
      );
    } catch {
      notify('Gagal menjalankan cleanup 15 hari.');
    } finally {
      setCleaningUp(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await adminLogin(loginEmail, loginPassword);
      const profile = await fetchAdminMe();
      setAdminProfile(profile);
      setLoginPassword('');
    } catch (err) {
      setLoginError((err as Error).message || 'Gagal login admin.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setAdminProfile(null);
  };

  const handleCanvaPngFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setOverlayDataUrl(dataUrl);
      try {
        const detected = await detectTransparentSlotsFromPng(dataUrl);
        setCanvasDims({ width: detected.width, height: detected.height });
        if (detected.slots.length > 0) {
          setSlots(detected.slots);
          setSelectedSlotIdx(0);
          notify(`Terdeteksi ${detected.slots.length} lubang transparan! Rapikan dengan cropper bila perlu.`);
        } else {
          notify('PNG dimuat. Gunakan cropper di kanvas untuk menyesuaikan kotak foto.');
        }
      } catch {
        notify('PNG dimuat. Atur posisi kotak slot di cropper.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAutoDetect = async () => {
    if (!overlayDataUrl) return;
    const detected = await detectTransparentSlotsFromPng(overlayDataUrl);
    setCanvasDims({ width: detected.width, height: detected.height });
    if (detected.slots.length > 0) {
      setSlots(detected.slots);
      setSelectedSlotIdx(0);
      notify(`Auto-deteksi menemukan ${detected.slots.length} slot foto!`);
    } else {
      notify('Tidak ditemukan area transparan terpisah. Seret kotak cropper secara manual.');
    }
  };

  const handleResetSlotPreset = (presetLayout: LayoutType) => {
    setFrameLayoutType(presetLayout);
    setSlots(getDefaultSlotsForLayout(presetLayout));
    setSelectedSlotIdx(0);
  };

  const handleSaveFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frameName.trim()) {
      notify('Isi nama layout terlebih dahulu.');
      return;
    }
    if (!overlayDataUrl) {
      notify('Tarik atau upload file PNG transparan dari Canva terlebih dahulu.');
      return;
    }
    setSavingFrame(true);
    try {
      await createCmsFrame({
        name: frameName.trim(),
        category: frameCategory,
        layoutType: frameLayoutType,
        slotCount: slots.length,
        canvasWidth: canvasDims.width,
        canvasHeight: canvasDims.height,
        slots,
        overlayDataUrl,
        isPremium: framePrice > 0,
        price: framePrice,
        badgeText:
          frameBadge.trim() || (framePrice > 0 ? `Rp${framePrice.toLocaleString('id-ID')}` : 'FREE'),
        showOnLanding,
        allowUserCustom,
      });
      await refreshFrames();
      setFrameName('');
      setOverlayDataUrl(null);
      notify('Layout PNG Canva berhasil disimpan ke CMS!');
    } catch (err) {
      notify((err as Error).message || 'Gagal menyimpan layout. Cek sesi login admin.');
    } finally {
      setSavingFrame(false);
    }
  };

  const handleToggleLandingFrame = async (frame: FrameTheme) => {
    try {
      await updateCmsFrame(frame.id, { showOnLanding: !frame.showOnLanding });
      await refreshFrames();
      notify(`Status Landing Page untuk "${frame.name}" diperbarui.`);
    } catch (err) {
      notify((err as Error).message || 'Gagal mengupdate status frame.');
    }
  };

  const handleDeleteFrame = async (id: string) => {
    try {
      await deleteCmsFrame(id);
      await refreshFrames();
      notify('Layout berhasil dinonaktifkan.');
    } catch {
      notify('Gagal menghapus layout.');
    }
  };

  const handleStickerFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStickerDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSticker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stickerName.trim() || !stickerDataUrl) {
      notify('Isi nama stiker dan pilih file gambar.');
      return;
    }
    setSavingSticker(true);
    try {
      const created = await createCmsSticker({
        name: stickerName.trim(),
        category: stickerCategory,
        imageDataUrl: stickerDataUrl,
      });
      setStickers((prev) => [created, ...prev]);
      setStickerName('');
      setStickerDataUrl(null);
      notify('Stiker berhasil disimpan ke katalog CMS!');
    } catch (err) {
      notify((err as Error).message || 'Gagal upload stiker.');
    } finally {
      setSavingSticker(false);
    }
  };

  const handleDeleteSticker = async (id: string) => {
    try {
      await deleteCmsSticker(id);
      setStickers((prev) => prev.filter((s) => s.id !== id));
      notify('Stiker dihapus.');
    } catch {
      notify('Gagal menghapus stiker.');
    }
  };

  const handleToggleFeaturedFrame = (frameId: string) => {
    setLandingConfig((prev) => {
      const exists = prev.featuredFrameIds.includes(frameId);
      return {
        ...prev,
        featuredFrameIds: exists
          ? prev.featuredFrameIds.filter((id) => id !== frameId)
          : [...prev.featuredFrameIds, frameId],
      };
    });
  };

  const handleSaveLanding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLanding(true);
    try {
      await updateLandingConfig({
        heroTitle: landingConfig.heroTitle,
        heroSubtitle: landingConfig.heroSubtitle,
        announcementText: landingConfig.announcementText,
        promoEnabled: landingConfig.promoEnabled,
        promoBadge: landingConfig.promoBadge,
        promoTitle: landingConfig.promoTitle,
        promoSubtitle: landingConfig.promoSubtitle,
        promoCode: landingConfig.promoCode,
        campaignEnabled: landingConfig.campaignEnabled,
        campaignName: landingConfig.campaignName,
        campaignTag: landingConfig.campaignTag,
        campaignBadge: landingConfig.campaignBadge,
        campaignTitle: landingConfig.campaignTitle,
        campaignSubtitle: landingConfig.campaignSubtitle,
        campaignAccentHex: landingConfig.campaignAccentHex,
        featuredFrameIds: landingConfig.featuredFrameIds,
      });
      notify('Konten & Promo Landing Page berhasil disimpan!');
    } catch (err) {
      notify((err as Error).message || 'Gagal menyimpan konfigurasi Landing Page.');
    } finally {
      setSavingLanding(false);
    }
  };

  // ==================== AUTH LOADING OR ADMIN LOGIN GATE ====================
  if (authChecking) {
    return (
      <div className="min-h-screen bg-warm-cream text-caramel-brown flex items-center justify-center p-gutter-md">
        <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] px-8 py-6 font-label text-label-lg">
          Memeriksa sesi admin Cheezu...
        </div>
      </div>
    );
  }

  if (!adminProfile) {
    return (
      <div className="min-h-screen bg-warm-cream text-caramel-brown flex flex-col items-center justify-center p-gutter-md">
        <div className="w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-display text-headline-md text-caramel-brown">cheezu CMS</span>
            <span className="px-3 py-1 rounded-full bg-primary-container border-2 border-caramel-brown font-label text-label-sm">
              Admin Only
            </span>
          </div>

          <div>
            <h1 className="font-headline text-headline-md text-caramel-brown">
              Login Admin Studio
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Masuk untuk mengelola layout PNG Canva, aset stiker, dan promo Landing Page.
            </p>
          </div>

          {loginError && (
            <div className="px-4 py-2.5 rounded-lg bg-error-container text-on-error-container border-2 border-caramel-brown font-label text-label-sm">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Email Admin</span>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@cheezu.id"
                className="px-4 py-2.5 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Password Admin</span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="w-full px-4 py-2.5 pr-11 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 text-on-surface-variant hover:text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loggingIn}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] font-label text-label-lg disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[20px]">lock_open</span>
              <span>{loggingIn ? 'Memverifikasi...' : 'Masuk ke Studio CMS'}</span>
            </button>
          </form>

          <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-body-sm">
            <Link href="/" className="font-label text-label-md underline">
              ← Kembali ke Beranda
            </Link>
            <span className="font-body text-label-sm text-on-surface-variant">
              Config via `ADMIN_EMAIL` / `ADMIN_PASSWORD`
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED CMS WORKSPACE ====================
  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Header */}
      <header className="w-full bg-warm-cream border-b-2 border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] hover:bg-surface-container font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span>Landing Page</span>
            </Link>
            <span className="font-display text-headline-md text-caramel-brown">cheezu CMS</span>
            <span className="px-3 py-1 rounded-full bg-secondary-container border border-caramel-brown font-label text-label-sm">
              Storage:{' '}
              {adminProfile.storageProvider === 'supabase'
                ? 'Supabase Cloud'
                : adminProfile.storageProvider === 'r2'
                  ? 'Cloudflare R2'
                  : 'Local Fallback (Dev)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm" role="tablist">
            {(
              [
                { id: 'frames', label: 'Layout Canva PNG', icon: 'dashboard_customize' },
                { id: 'stickers', label: 'Aset Stiker', icon: 'sentiment_satisfied' },
                { id: 'landing', label: 'Landing & Promo', icon: 'web' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-full border-2 border-caramel-brown font-label text-label-md transition-colors ${
                    active
                      ? 'bg-cheddar-yellow text-on-primary shadow-[0_3px_0_#4A3B32]'
                      : 'bg-butter-white text-caramel-brown hover:bg-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-error-container font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-page-margin py-gutter-lg flex flex-col gap-gutter-xl">
        {/* Compact Studio Overview & 15-Day Cleanup Bar */}
        {adminStats && (
          <section
            aria-label="Ringkasan Studio"
            className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_4px_0_#E6D8C5] px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex flex-wrap items-center gap-gutter-lg">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-on-surface-variant">Sesi Aktif (&lt;15 Hari)</span>
                <span className="font-display text-title-lg tabular-nums">{adminStats.activeSessions}</span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-on-surface-variant">Transaksi QRIS Lunas</span>
                <span className="font-display text-title-lg tabular-nums">
                  {adminStats.settledTransactions} (Rp{adminStats.totalRevenueIdr.toLocaleString('id-ID')})
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-on-surface-variant">Database Mode</span>
                <span className="font-label text-label-md">
                  {adminStats.databaseMode === 'postgresql' ? 'Supabase PostgreSQL' : 'Memory Fallback'}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={cleaningUp}
              onClick={() => void handleManualCleanup()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown hover:bg-primary-container font-label text-label-sm disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">cleaning_services</span>
              <span>{cleaningUp ? 'Membersihkan...' : 'Jalankan Cleanup >15 Hari'}</span>
            </button>
          </section>
        )}

        {/* ==================== TAB 1: CANVA PNG LAYOUTS (DRAG & DROP CROPPER) ==================== */}
        {tab === 'frames' && (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
              <div className="lg:col-span-6">
                <VisualSlotCropper
                  overlayDataUrl={overlayDataUrl}
                  canvasDims={canvasDims}
                  slots={slots}
                  selectedSlotIdx={selectedSlotIdx}
                  onSelectSlot={setSelectedSlotIdx}
                  onChangeSlots={setSlots}
                  onUploadFile={handleCanvaPngFile}
                  onAutoDetect={handleAutoDetect}
                  onResetPreset={handleResetSlotPreset}
                />
              </div>

              {/* Right: Frame Metadata Form */}
              <form
                onSubmit={handleSaveFrame}
                className="lg:col-span-6 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
              >
                <h2 className="font-headline text-headline-md text-caramel-brown">
                  Metadata Layout Canva
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Aset PNG disimpan ke storage server ({adminProfile.storageProvider === 'supabase' ? 'Supabase Bucket' : 'Storage Fallback siap dihubungkan ke Supabase'}).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Nama Layout</span>
                    <input
                      type="text"
                      value={frameName}
                      onChange={(e) => setFrameName(e.target.value)}
                      placeholder="Contoh: Angel Numbers 777"
                      className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Kategori / Musim Campaign</span>
                    <select
                      value={frameCategory}
                      onChange={(e) => setFrameCategory(e.target.value)}
                      className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                    >
                      <option>Classic Strips</option>
                      <option>Korea</option>
                      <option>Retro</option>
                      <option>Minimalis</option>
                      <option>Ramadhan</option>
                      <option>Lebaran</option>
                      <option>Natal</option>
                      <option>Tahun Baru</option>
                      <option>Valentine</option>
                      <option>Wisuda</option>
                      <option>Birthday</option>
                      <option>Event</option>
                      <option>Wedding</option>
                      <option>Special Formats</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Harga (0 = Gratis)</span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={framePrice}
                      onChange={(e) => setFramePrice(Number(e.target.value))}
                      className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Teks Badge</span>
                    <input
                      type="text"
                      value={frameBadge}
                      onChange={(e) => setFrameBadge(e.target.value)}
                      placeholder="NEW LAYOUT / FREE / Rp10.000"
                      className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-gutter-lg pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-md">
                    <input
                      type="checkbox"
                      checked={showOnLanding}
                      onChange={(e) => setShowOnLanding(e.target.checked)}
                      className="w-4 h-4 rounded border-caramel-brown text-cheddar-yellow"
                    />
                    <span>Tampilkan di Landing Page</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-md">
                    <input
                      type="checkbox"
                      checked={allowUserCustom}
                      onChange={(e) => setAllowUserCustom(e.target.checked)}
                      className="w-4 h-4 rounded border-caramel-brown text-cheddar-yellow"
                    />
                    <span>Izinkan Custom Warna/Teks oleh User</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingFrame}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] font-label text-label-lg disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[20px]">save</span>
                  <span>{savingFrame ? 'Menyimpan ke CMS...' : 'Simpan Layout ke CMS'}</span>
                </button>
              </form>
            </section>

            {/* Existing CMS Frames Catalog */}
            <section className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Daftar Layout Aktif ({framesCatalog.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {framesCatalog.map((item) => (
                  <div
                    key={item.id}
                    className="bg-warm-cream border-2 border-caramel-brown rounded-lg p-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 shrink-0">
                        <FramePreviewCard frame={item} compact />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-sm truncate">{item.name}</span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {item.category} · {item.badgeText}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleLandingFrame(item)}
                        className={`px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                          item.showOnLanding
                            ? 'bg-matcha-green text-on-secondary'
                            : 'bg-butter-white text-on-surface-variant'
                        }`}
                      >
                        {item.showOnLanding ? 'Di Landing' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFrame(item.id)}
                        title="Nonaktifkan layout"
                        className="w-8 h-8 rounded-full bg-butter-white border border-caramel-brown flex items-center justify-center text-error hover:bg-error-container"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* ==================== TAB 2: STICKER ASSETS (DRAG & DROP) ==================== */}
        {tab === 'stickers' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            <form
              onSubmit={handleSaveSticker}
              className="lg:col-span-5 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Upload Aset Stiker Awal
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Tambahkan stiker PNG/SVG buatanmu agar pengguna bisa menempel, memutar, dan ubah ukuran stiker di hasil foto.
              </p>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Nama Stiker</span>
                <input
                  type="text"
                  value={stickerName}
                  onChange={(e) => setStickerName(e.target.value)}
                  placeholder="Contoh: Pita Coquette"
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Kategori / Musim Stiker</span>
                <select
                  value={stickerCategory}
                  onChange={(e) => setStickerCategory(e.target.value)}
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                >
                  <option>Cute</option>
                  <option>Cheezu</option>
                  <option>Y2K</option>
                  <option>Ramadhan</option>
                  <option>Lebaran</option>
                  <option>Natal</option>
                  <option>Tahun Baru</option>
                  <option>Valentine</option>
                  <option>Wisuda</option>
                  <option>Wedding</option>
                </select>
              </label>

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setStickerDragOver(true);
                }}
                onDragLeave={() => setStickerDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setStickerDragOver(false);
                  handleStickerFile(e.dataTransfer.files?.[0]);
                }}
                className={`cursor-pointer min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-caramel-brown font-label text-label-md transition-colors ${
                  stickerDragOver
                    ? 'bg-cheddar-yellow/35'
                    : 'bg-surface-container hover:bg-primary-container'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">add_photo_alternate</span>
                <span>
                  {stickerDataUrl
                    ? 'Ganti File Stiker'
                    : 'Tarik atau pilih file PNG / SVG / WebP'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => handleStickerFile(e.target.files?.[0])}
                />
              </label>

              {stickerDataUrl && (
                <div className="flex justify-center p-3 bg-warm-cream border-2 border-caramel-brown rounded-lg">
                  <img src={stickerDataUrl} alt="Preview Stiker" className="w-20 h-20 object-contain" />
                </div>
              )}

              <button
                type="submit"
                disabled={savingSticker}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg"
              >
                <span>{savingSticker ? 'Mengupload...' : 'Simpan Stiker ke CMS'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Katalog Stiker ({STICKER_DEFINITIONS.length + stickers.length})
              </h2>

              <div>
                <h3 className="font-title text-title-sm text-on-surface-variant mb-2">
                  Stiker Bawaan Cheezu (8)
                </h3>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {STICKER_DEFINITIONS.map((st) => (
                    <div
                      key={st.id}
                      title={st.label}
                      className="bg-warm-cream border-2 border-caramel-brown rounded-lg p-2 flex items-center justify-center aspect-square"
                    >
                      <StickerSvg id={st.id} className="w-8 h-8" />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-title text-title-sm text-on-surface-variant mb-2">
                  Stiker Upload dari CMS ({stickers.length})
                </h3>
                {stickers.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Belum ada stiker tambahan. Tarik &amp; upload stiker pertamamu di panel kiri!
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                    {stickers.map((st) => (
                      <div
                        key={st.id}
                        className="relative bg-warm-cream border-2 border-caramel-brown rounded-lg p-2 flex flex-col items-center gap-1"
                      >
                        <img src={st.imageUrl} alt={st.name} className="w-12 h-12 object-contain" />
                        <span className="font-label text-label-sm truncate max-w-full">{st.name}</span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSticker(st.id)}
                          aria-label={`Hapus ${st.name}`}
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-error text-on-error border border-caramel-brown text-xs flex items-center justify-center"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 3: LANDING PAGE & PROMO CONFIG ==================== */}
        {tab === 'landing' && (
          <form
            onSubmit={handleSaveLanding}
            className="max-w-3xl bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-lg"
          >
            <div>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Pengaturan Hero &amp; Promo Landing Page
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Ubah teks hero, banner promo aktif, dan pilih frame unggulan yang ditandai populer di beranda.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-md">
              <h3 className="font-title text-title-sm text-caramel-brown border-b border-outline-variant pb-1">
                1. Hero Beranda
              </h3>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Badge Status Navbar</span>
                <input
                  type="text"
                  value={landingConfig.announcementText}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, announcementText: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Judul Utama Hero</span>
                <input
                  type="text"
                  value={landingConfig.heroTitle}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, heroTitle: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Subjudul Hero</span>
                <textarea
                  rows={2}
                  value={landingConfig.heroSubtitle}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, heroSubtitle: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>
            </div>

            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-outline-variant pb-1">
                <h3 className="font-title text-title-sm text-caramel-brown">
                  2. Banner Promo Beranda
                </h3>
                <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-md">
                  <input
                    type="checkbox"
                    checked={landingConfig.promoEnabled}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, promoEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-caramel-brown"
                  />
                  <span>Aktifkan Banner Promo</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Badge Promo</span>
                  <input
                    type="text"
                    value={landingConfig.promoBadge}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, promoBadge: e.target.value }))
                    }
                    className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Kode Promo (Opsional)</span>
                  <input
                    type="text"
                    value={landingConfig.promoCode}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, promoCode: e.target.value }))
                    }
                    className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Judul Promo</span>
                <input
                  type="text"
                  value={landingConfig.promoTitle}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, promoTitle: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Deskripsi Promo</span>
                <textarea
                  rows={2}
                  value={landingConfig.promoSubtitle}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, promoSubtitle: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="font-title text-title-sm text-caramel-brown border-b border-outline-variant pb-1">
                3. Frame Unggulan di Landing Page
              </h3>
              <div className="flex flex-wrap gap-2">
                {framesCatalog.map((f) => {
                  const active = landingConfig.featuredFrameIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleToggleFeaturedFrame(f.id)}
                      className={`px-3 py-1.5 rounded-full border-2 border-caramel-brown font-label text-label-sm ${
                        active
                          ? 'bg-matcha-green text-on-secondary'
                          : 'bg-warm-cream text-caramel-brown'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-md pt-2">
              <div className="flex items-center justify-between border-b border-outline-variant pb-1">
                <h3 className="font-title text-title-sm text-caramel-brown">
                  4. Campaign Musiman (Ramadhan / Lebaran / Natal / Wisuda)
                </h3>
                <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-md">
                  <input
                    type="checkbox"
                    checked={landingConfig.campaignEnabled}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, campaignEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-caramel-brown"
                  />
                  <span>Aktifkan Campaign</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Nama Campaign</span>
                  <input
                    type="text"
                    value={landingConfig.campaignName}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, campaignName: e.target.value }))
                    }
                    placeholder="Contoh: Ramadhan Kareem"
                    className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Tag Kategori (Frame/Stiker)</span>
                  <select
                    value={landingConfig.campaignTag}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, campaignTag: e.target.value }))
                    }
                    className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  >
                    <option>Ramadhan</option>
                    <option>Lebaran</option>
                    <option>Natal</option>
                    <option>Tahun Baru</option>
                    <option>Valentine</option>
                    <option>Wisuda</option>
                    <option>Wedding</option>
                    <option>Event</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Badge Campaign</span>
                  <input
                    type="text"
                    value={landingConfig.campaignBadge}
                    onChange={(e) =>
                      setLandingConfig((prev) => ({ ...prev, campaignBadge: e.target.value }))
                    }
                    placeholder="EDISI RAMADHAN"
                    className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Judul Campaign</span>
                <input
                  type="text"
                  value={landingConfig.campaignTitle}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, campaignTitle: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Deskripsi Campaign</span>
                <textarea
                  rows={2}
                  value={landingConfig.campaignSubtitle}
                  onChange={(e) =>
                    setLandingConfig((prev) => ({ ...prev, campaignSubtitle: e.target.value }))
                  }
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-md mr-1">Warna Aksen Campaign:</span>
                {[
                  { label: 'Matcha Ramadhan', hex: '#84A98C' },
                  { label: 'Cheddar Gold', hex: '#F59E0B' },
                  { label: 'Strawberry Rose', hex: '#F28482' },
                  { label: 'Warm Butter', hex: '#FFDDB8' },
                ].map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.label}
                    onClick={() =>
                      setLandingConfig((prev) => ({ ...prev, campaignAccentHex: c.hex }))
                    }
                    className={`w-8 h-8 rounded-full border-2 border-caramel-brown ${
                      landingConfig.campaignAccentHex === c.hex
                        ? 'ring-2 ring-cheddar-yellow scale-110'
                        : ''
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingLanding}
              className="min-h-[44px] self-start inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg"
            >
              <span>{savingLanding ? 'Menyimpan...' : 'Simpan Konten Landing'}</span>
            </button>
          </form>
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
