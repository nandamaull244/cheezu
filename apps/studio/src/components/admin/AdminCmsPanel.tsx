'use client';

import React, { useEffect, useState } from 'react';
import {
  detectTransparentSlotsFromPng,
  formatRupiah,
  getDefaultSlotsForLayout,
  getLayoutLabel,
  LAYOUT_OPTIONS,
  type FrameSlotCoord,
  type FrameTheme,
  type LayoutType,
} from '@cheezu/image-engine';
import { STICKER_DEFINITIONS, StickerSvg } from '@cheezu/ui-kit';
import { AdminBackgroundsPanel } from '@/components/admin/AdminBackgroundsPanel';
import { RupiahInput } from '@/components/admin/RupiahInput';
import { FramePreviewCard } from '@/components/FramePreviewCard';
import { VisualSlotCropper } from '@/components/VisualSlotCropper';
import {
  createCmsFrame,
  createCmsSticker,
  createCmsTestimonial,
  deleteCmsFrame,
  deleteCmsSticker,
  deleteCmsTestimonial,
  fetchAdminTestimonials,
  updateCmsFrame,
  updateCmsTestimonial,
  updateLandingConfig,
  type CmsStickerAsset,
  type LandingConfigData,
  type TestimonialCategory,
  type TestimonialItem,
} from '@/lib/api';

const DEFAULT_CANVAS_DIMS: Record<LayoutType, { width: number; height: number }> = {
  '1x1-landscape': { width: 1200, height: 900 },
  '1x1-portrait': { width: 900, height: 1200 },
  'strip-1x2': { width: 600, height: 960 },
  'strip-1x3': { width: 600, height: 1440 },
  'strip-1x4': { width: 600, height: 1800 },
  'grid-2x2': { width: 954, height: 798 },
  'grid-2x3': { width: 914, height: 1101 },
  horizontal: { width: 1550, height: 560 },
  custom: { width: 600, height: 1800 },
};

function inferLayoutFromUpload(slotCount: number, width: number, height: number): LayoutType {
  if (slotCount === 1) return width >= height ? '1x1-landscape' : '1x1-portrait';
  if (slotCount === 2) return 'strip-1x2';
  if (slotCount === 3) return 'strip-1x3';
  if (slotCount >= 5) return 'grid-2x3';
  if (width > height * 1.15) return 'horizontal';
  if (height > 0 && width / height >= 0.55) return 'grid-2x2';
  return 'strip-1x4';
}

type CmsSubTab = 'frames' | 'stickers' | 'backgrounds' | 'promo' | 'testimonials' | 'landing';

export function AdminCmsPanel({
  storageProvider,
  framesCatalog,
  refreshFrames,
  stickers,
  setStickers,
  landingConfig,
  setLandingConfig,
  notify,
  onMutated,
}: {
  storageProvider: 'supabase' | 'r2' | 'local';
  framesCatalog: FrameTheme[];
  refreshFrames: () => Promise<void>;
  stickers: CmsStickerAsset[];
  setStickers: React.Dispatch<React.SetStateAction<CmsStickerAsset[]>>;
  landingConfig: LandingConfigData;
  setLandingConfig: React.Dispatch<React.SetStateAction<LandingConfigData>>;
  notify: (msg: string) => void;
  onMutated: () => void;
}) {
  const [subTab, setSubTab] = useState<CmsSubTab>('frames');

  // --- Sub-tab 1: Upload Frame Canva PNG ---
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

  // Per-frame inline price/badge editing state
  const [editingFrameId, setEditingFrameId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState(0);
  const [editBadge, setEditBadge] = useState('');
  const [editAllowCustom, setEditAllowCustom] = useState(false);
  const [editLayoutType, setEditLayoutType] = useState<LayoutType>('strip-1x4');
  const [savingEditId, setSavingEditId] = useState<string | null>(null);

  // --- Sub-tab 2: Sticker Assets ---
  const [stickerName, setStickerName] = useState('');
  const [stickerCategory, setStickerCategory] = useState('Cute');
  const [stickerDataUrl, setStickerDataUrl] = useState<string | null>(null);
  const [stickerDragOver, setStickerDragOver] = useState(false);
  const [savingSticker, setSavingSticker] = useState(false);

  // --- Sub-tab 3: Landing Config ---
  const [savingLanding, setSavingLanding] = useState(false);

  // --- Sub-tab 4: Testimonials & Gallery ---
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [tstName, setTstName] = useState('');
  const [tstCategory, setTstCategory] = useState<TestimonialCategory>('STUDIO');
  const [tstEventLabel, setTstEventLabel] = useState('');
  const [tstQuote, setTstQuote] = useState('');
  const [tstDataUrl, setTstDataUrl] = useState<string | null>(null);
  const [savingTst, setSavingTst] = useState(false);

  useEffect(() => {
    void fetchAdminTestimonials().then(setTestimonials);
  }, []);

  const handleTstFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      notify('Ukuran foto dokumentasi maksimal 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setTstDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tstName.trim() || !tstQuote.trim() || !tstDataUrl) {
      notify('Isi nama pengguna, kata-kata testimoni, dan unggah foto dokumentasi.');
      return;
    }
    setSavingTst(true);
    try {
      const created = await createCmsTestimonial({
        name: tstName.trim(),
        category: tstCategory,
        eventLabel: tstEventLabel.trim() || undefined,
        quote: tstQuote.trim(),
        imageDataUrl: tstDataUrl,
      });
      setTestimonials((prev) => [created, ...prev]);
      setTstName('');
      setTstEventLabel('');
      setTstQuote('');
      setTstDataUrl(null);
      onMutated();
      notify('Testimoni & foto dokumentasi ditambahkan ke galeri Landing Page.');
    } catch (err) {
      notify((err as Error).message || 'Gagal menambah testimoni.');
    } finally {
      setSavingTst(false);
    }
  };

  const handleToggleTestimonialActive = async (item: TestimonialItem) => {
    try {
      const updated = await updateCmsTestimonial(item.id, { isActive: !item.isActive });
      setTestimonials((prev) => prev.map((t) => (t.id === item.id ? updated : t)));
      notify(updated.isActive ? 'Testimoni ditampilkan di galeri.' : 'Testimoni disembunyikan.');
    } catch {
      notify('Gagal mengubah visibilitas testimoni.');
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    try {
      await deleteCmsTestimonial(id);
      setTestimonials((prev) => prev.filter((t) => t.id !== id));
      onMutated();
      notify('Testimoni dihapus dari galeri.');
    } catch {
      notify('Gagal menghapus testimoni.');
    }
  };

  const handleCanvaPngFile = (file: File) => {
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
          setFrameLayoutType(
            inferLayoutFromUpload(detected.slots.length, detected.width, detected.height)
          );
          notify(`Terdeteksi ${detected.slots.length} lubang transparan! Rapikan dengan cropper.`);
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
      setFrameLayoutType(
        inferLayoutFromUpload(detected.slots.length, detected.width, detected.height)
      );
      notify(`Auto-deteksi menemukan ${detected.slots.length} slot foto!`);
    } else {
      notify('Tidak ditemukan area transparan terpisah. Seret kotak cropper secara manual.');
    }
  };

  const handleResetSlotPreset = (presetLayout: LayoutType) => {
    setFrameLayoutType(presetLayout);
    setSlots(getDefaultSlotsForLayout(presetLayout));
    if (!overlayDataUrl) {
      setCanvasDims(DEFAULT_CANVAS_DIMS[presetLayout]);
    }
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
          frameBadge.trim() || (framePrice > 0 ? formatRupiah(framePrice) : 'FREE'),
        showOnLanding,
        allowUserCustom,
      });
      await refreshFrames();
      onMutated();
      setFrameName('');
      setOverlayDataUrl(null);
      setCanvasDims(DEFAULT_CANVAS_DIMS[frameLayoutType]);
      notify('Layout PNG Canva berhasil disimpan ke CMS!');
    } catch (err) {
      notify((err as Error).message || 'Gagal menyimpan layout.');
    } finally {
      setSavingFrame(false);
    }
  };

  const startEditFrame = (item: FrameTheme) => {
    setEditingFrameId(item.id);
    setEditPrice(item.price);
    setEditBadge(item.badgeText);
    setEditAllowCustom(Boolean(item.allowUserCustom));
    setEditLayoutType(
      item.layoutType && item.layoutType !== 'custom' ? item.layoutType : 'strip-1x4'
    );
  };

  const handleSaveFramePrice = async (item: FrameTheme) => {
    setSavingEditId(item.id);
    try {
      const cleanPrice = Math.max(0, Math.round(editPrice));
      await updateCmsFrame(item.id, {
        price: cleanPrice,
        isPremium: cleanPrice > 0,
        badgeText: editBadge.trim() || (cleanPrice > 0 ? formatRupiah(cleanPrice) : 'FREE'),
        allowUserCustom: editAllowCustom,
        ...(item.overlayUrl ? { layoutType: editLayoutType } : {}),
      });
      await refreshFrames();
      onMutated();
      setEditingFrameId(null);
      notify(`Pengaturan "${item.name}" berhasil diperbarui.`);
    } catch {
      notify('Gagal memperbarui harga frame.');
    } finally {
      setSavingEditId(null);
    }
  };

  const handleToggleLandingFrame = async (frame: FrameTheme) => {
    try {
      await updateCmsFrame(frame.id, { showOnLanding: !frame.showOnLanding });
      await refreshFrames();
      notify(`Status Landing Page untuk "${frame.name}" diperbarui.`);
    } catch {
      notify('Gagal mengupdate status frame.');
    }
  };

  const handleDeleteFrame = async (id: string) => {
    try {
      await deleteCmsFrame(id);
      await refreshFrames();
      onMutated();
      notify('Layout berhasil dinonaktifkan.');
    } catch {
      notify('Gagal menghapus layout.');
    }
  };

  const handleStickerFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setStickerDataUrl(reader.result);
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
      onMutated();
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
      onMutated();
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

  const handleTogglePromoFrame = (frameId: string) => {
    setLandingConfig((prev) => {
      const current = prev.promoFrameIds ?? [];
      const exists = current.includes(frameId);
      return {
        ...prev,
        promoFrameIds: exists
          ? current.filter((id) => id !== frameId)
          : [...current, frameId],
      };
    });
  };

  const handleSaveLanding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLanding(true);
    try {
      const updated = await updateLandingConfig({
        heroTitle: landingConfig.heroTitle,
        heroSubtitle: landingConfig.heroSubtitle,
        announcementText: landingConfig.announcementText,
        promoEnabled: landingConfig.promoEnabled,
        promoBadge: landingConfig.promoBadge,
        promoTitle: landingConfig.promoTitle,
        promoSubtitle: landingConfig.promoSubtitle,
        promoCode: landingConfig.promoCode,
        promoPrice: landingConfig.promoPrice ?? 0,
        promoFrameIds: landingConfig.promoFrameIds ?? [],
        campaignEnabled: landingConfig.campaignEnabled,
        campaignName: landingConfig.campaignName,
        campaignTag: landingConfig.campaignTag,
        campaignBadge: landingConfig.campaignBadge,
        campaignTitle: landingConfig.campaignTitle,
        campaignSubtitle: landingConfig.campaignSubtitle,
        campaignAccentHex: landingConfig.campaignAccentHex,
        featuredFrameIds: landingConfig.featuredFrameIds,
      });
      setLandingConfig(updated);
      notify('Pengaturan Promo & Konten Landing Page disimpan!');
    } catch (err) {
      notify((err as Error).message || 'Gagal menyimpan konfigurasi Landing Page.');
    } finally {
      setSavingLanding(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Sub-navigation inside CMS */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Menu CMS">
        {(
          [
            { id: 'frames', label: 'Frame Canva & Harga', icon: 'dashboard_customize' },
            { id: 'promo', label: 'Promo & Bundle', icon: 'confirmation_number' },
            { id: 'stickers', label: 'Aset Stiker', icon: 'sentiment_satisfied' },
            { id: 'backgrounds', label: 'Background', icon: 'landscape' },
            { id: 'testimonials', label: 'Testimoni & Galeri', icon: 'photo_album' },
            { id: 'landing', label: 'Landing & Campaign', icon: 'web' },
          ] as const
        ).map((item) => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(item.id)}
              className={`cheezu-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-2 border-caramel-brown font-label text-label-md ${
                active
                  ? 'bg-cheddar-yellow text-on-primary shadow-[0_3px_0_#4A3B32]'
                  : 'bg-butter-white text-caramel-brown hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== SUB-TAB 1: FRAMES + INLINE PRICE EDIT ==================== */}
      {subTab === 'frames' && (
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

            <form
              onSubmit={handleSaveFrame}
              className="lg:col-span-6 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Tambah Layout Canva PNG
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Aset PNG disimpan ke {storageProvider === 'supabase' ? 'Supabase Bucket' : storageProvider.toUpperCase()}.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1 sm:col-span-2">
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
                  <span className="font-label text-label-md">Kategori / Musim</span>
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

                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Harga (Rp0 = Gratis)</span>
                  <RupiahInput
                    ariaLabel="Harga Frame Baru"
                    value={framePrice}
                    onChange={setFramePrice}
                  />
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Tipe Tata Letak (Filter Studio)</span>
                  <select
                    value={frameLayoutType}
                    onChange={(e) => {
                      const next = e.target.value as LayoutType;
                      setFrameLayoutType(next);
                      if (!overlayDataUrl) {
                        setCanvasDims(DEFAULT_CANVAS_DIMS[next]);
                        setSlots(getDefaultSlotsForLayout(next));
                        setSelectedSlotIdx(0);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  >
                    {LAYOUT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} ({opt.slotCount} Foto)
                      </option>
                    ))}
                  </select>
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
                <label className="inline-flex items-center gap-2 font-label text-label-md">
                  <input
                    type="checkbox"
                    checked={showOnLanding}
                    onChange={(e) => setShowOnLanding(e.target.checked)}
                    className="w-4 h-4 rounded border-caramel-brown"
                  />
                  <span>Tampilkan di Landing Page</span>
                </label>

                <label className="inline-flex items-center gap-2 font-label text-label-md">
                  <input
                    type="checkbox"
                    checked={allowUserCustom}
                    onChange={(e) => setAllowUserCustom(e.target.checked)}
                    className="w-4 h-4 rounded border-caramel-brown"
                  />
                  <span>Izinkan Custom Warna/Teks</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingFrame}
                className="cheezu-press min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container font-label text-label-lg disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  save
                </span>
                <span>{savingFrame ? 'Menyimpan ke CMS...' : 'Simpan Layout ke CMS'}</span>
              </button>
            </form>
          </section>

          {/* Existing CMS Frames Catalog with Per-Frame Price Editor */}
          <section className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Daftar Frame &amp; Pengaturan Harga Per Frame ({framesCatalog.length})
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Klik tombol Ubah Harga pada frame mana pun untuk mengatur tarif QRIS satuan (Rp0 = Gratis) dan badge secara langsung.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
              {framesCatalog.map((item) => {
                const isEditing = editingFrameId === item.id;
                return (
                  <div
                    key={item.id}
                    className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 shrink-0">
                          <FramePreviewCard frame={item} compact />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-sm truncate">{item.name}</span>
                          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                            {item.category} · {item.price > 0 ? formatRupiah(item.price) : 'Gratis'}
                          </span>
                          <span className="font-label text-[11px] text-on-surface-variant">
                            {item.overlayUrl ? getLayoutLabel(item.layoutType) : 'Semua Tata Letak'} · Badge: {item.badgeText}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleLandingFrame(item)}
                          className={`cheezu-press px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                            item.showOnLanding
                              ? 'bg-matcha-green text-on-secondary'
                              : 'bg-butter-white text-on-surface-variant'
                          }`}
                        >
                          {item.showOnLanding ? 'Di Landing' : 'Hidden'}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingFrameId(null) : startEditFrame(item)
                            }
                            className="cheezu-press px-2.5 py-1 rounded-full bg-primary-container border border-caramel-brown font-label text-[11px]"
                          >
                            {isEditing ? 'Tutup' : 'Ubah Harga'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteFrame(item.id)}
                            aria-label={`Nonaktifkan ${item.name}`}
                            className="cheezu-press w-7 h-7 rounded-full bg-butter-white border border-caramel-brown flex items-center justify-center text-error hover:bg-error-container"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="bg-butter-white border border-caramel-brown rounded-lg p-gutter-sm flex flex-col gap-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-label text-[11px]">Harga</span>
                            <RupiahInput
                              compact
                              ariaLabel={`Harga frame ${item.name}`}
                              value={editPrice}
                              onChange={setEditPrice}
                            />
                          </div>
                          <label className="flex flex-col gap-0.5">
                            <span className="font-label text-[11px]">Teks Badge</span>
                            <input
                              type="text"
                              value={editBadge}
                              onChange={(e) => setEditBadge(e.target.value)}
                              className="px-2.5 py-1 rounded bg-warm-cream border border-caramel-brown font-body text-body-sm"
                            />
                          </label>
                        </div>
                        {item.overlayUrl && (
                          <label className="flex flex-col gap-0.5">
                            <span className="font-label text-[11px]">Tipe Tata Letak (Filter Studio)</span>
                            <select
                              value={editLayoutType}
                              onChange={(e) => setEditLayoutType(e.target.value as LayoutType)}
                              className="px-2.5 py-1 rounded bg-warm-cream border border-caramel-brown font-body text-body-sm"
                            >
                              {LAYOUT_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label} ({opt.slotCount} Foto)
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 font-label text-[11px]">
                            <input
                              type="checkbox"
                              checked={editAllowCustom}
                              onChange={(e) => setEditAllowCustom(e.target.checked)}
                            />
                            <span>Custom Warna User</span>
                          </label>
                          <button
                            type="button"
                            disabled={savingEditId === item.id}
                            onClick={() => void handleSaveFramePrice(item)}
                            className="cheezu-press px-3 py-1 rounded-full bg-cheddar-yellow text-on-primary border border-caramel-brown font-label text-[11px]"
                          >
                            {savingEditId === item.id ? 'Menyimpan...' : 'Simpan Harga'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* ==================== SUB-TAB 2: STICKER ASSETS ==================== */}
      {subTab === 'stickers' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <form
            onSubmit={handleSaveSticker}
            className="lg:col-span-5 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Upload Aset Stiker Awal
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Tambahkan stiker PNG/SVG agar pengguna dapat menempel, memutar, dan mengubah ukuran stiker di studio.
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
              <span className="font-label text-label-md">Kategori / Musim</span>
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
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                add_photo_alternate
              </span>
              <span>
                {stickerDataUrl ? 'Ganti File Stiker' : 'Tarik atau pilih file PNG / SVG / WebP'}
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
              className="cheezu-press min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg"
            >
              <span>{savingSticker ? 'Mengupload...' : 'Simpan Stiker ke CMS'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Katalog Stiker ({STICKER_DEFINITIONS.length + stickers.length})
            </h2>

            <div>
              <h3 className="font-title text-title-sm text-on-surface-variant mb-2">
                Stiker Bawaan Cheezu ({STICKER_DEFINITIONS.length})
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
                  Belum ada stiker tambahan. Tarik &amp; upload stiker pertamamu di panel kiri.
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

      {/* ==================== SUB-TAB 2B: PROMO BANNER & UNLOCK BUNDLE ==================== */}
      {subTab === 'promo' && (
        <form
          onSubmit={handleSaveLanding}
          className="max-w-3xl bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant">
            <div>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Konfigurasi Promo &amp; Bundle Unlock Frame
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Atur tampil/sembunyi banner promo di Beranda serta daftar frame yang otomatis terbuka saat promo dibeli.
              </p>
            </div>
            <label className="cheezu-press cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-full border-2 border-caramel-brown bg-warm-cream font-label text-label-md">
              <input
                type="checkbox"
                checked={landingConfig.promoEnabled}
                onChange={(e) =>
                  setLandingConfig((prev) => ({ ...prev, promoEnabled: e.target.checked }))
                }
                className="w-4 h-4 rounded border-caramel-brown"
              />
              <span>{landingConfig.promoEnabled ? 'Promo Ditampilkan' : 'Promo Disembunyikan'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Badge Promo</span>
              <input
                type="text"
                value={landingConfig.promoBadge}
                onChange={(e) =>
                  setLandingConfig((prev) => ({ ...prev, promoBadge: e.target.value }))
                }
                className="px-3.5 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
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
                className="px-3.5 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
              />
            </label>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md">Harga Paket Promo (0 = Gratis)</span>
              <RupiahInput
                compact
                ariaLabel="Harga Paket Promo"
                value={landingConfig.promoPrice ?? 0}
                onChange={(nextVal) =>
                  setLandingConfig((prev) => ({ ...prev, promoPrice: nextVal }))
                }
              />
            </div>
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

          <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-title text-title-sm text-caramel-brown">
                  Frame yang Ke-Unlock saat Membeli Promo ({(landingConfig.promoFrameIds ?? []).length})
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Pilih frame premium atau edisi spesial yang langsung terbuka semuanya bagi pembeli paket promo ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setLandingConfig((prev) => ({
                    ...prev,
                    promoFrameIds: framesCatalog.filter((f) => f.isPremium).map((f) => f.id),
                  }))
                }
                className="cheezu-press px-3 py-1 rounded-full bg-butter-white border border-caramel-brown font-label text-[11px]"
              >
                Pilih Semua Frame Premium
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {framesCatalog.map((f) => {
                const selected = (landingConfig.promoFrameIds ?? []).includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleTogglePromoFrame(f.id)}
                    className={`cheezu-press text-left px-3.5 py-2.5 rounded-xl border-2 border-caramel-brown flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-matcha-green text-on-secondary'
                        : 'bg-warm-cream text-caramel-brown'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-title text-title-sm block truncate">
                        {selected ? '✓ ' : ''}
                        {f.name}
                      </span>
                      <span className="font-label text-[11px] opacity-85">
                        {f.category} · {f.isPremium ? formatRupiah(f.price) : 'Gratis'}
                      </span>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-butter-white/90 text-caramel-brown border border-caramel-brown font-label text-[10px]">
                      {selected ? 'Termasuk' : 'Tidak'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingLanding}
            className="cheezu-press min-h-[44px] self-start inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg"
          >
            <span>{savingLanding ? 'Menyimpan...' : 'Simpan Pengaturan Promo'}</span>
          </button>
        </form>
      )}

      {/* ==================== SUB-TAB 4: TESTIMONIALS & DOCUMENTATION GALLERY ==================== */}
      {subTab === 'backgrounds' && <AdminBackgroundsPanel notify={notify} />}

      {subTab === 'testimonials' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <form
            onSubmit={handleSaveTestimonial}
            className="lg:col-span-5 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Tambah Testimoni &amp; Foto Momen
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Foto dokumentasi dan kata-kata dari pengguna Studio Online, Kiosk, Wedding, atau LDR Room.
              </p>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Nama Pengguna / Acara *</span>
              <input
                type="text"
                required
                value={tstName}
                onChange={(e) => setTstName(e.target.value)}
                placeholder="Contoh: Nadia & Fajar Wedding"
                className="px-3.5 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Kategori Layanan</span>
                <select
                  value={tstCategory}
                  onChange={(e) => setTstCategory(e.target.value as TestimonialCategory)}
                  className="px-3 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                >
                  <option value="STUDIO">Studio Online</option>
                  <option value="KIOSK">Kiosk Booth</option>
                  <option value="WEDDING">Paket Wedding</option>
                  <option value="LDR">LDR Room</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Label Lokasi / Info</span>
                <input
                  type="text"
                  value={tstEventLabel}
                  onChange={(e) => setTstEventLabel(e.target.value)}
                  placeholder="Contoh: Bandung · 4-Cut"
                  className="px-3 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Kata-kata / Testimoni *</span>
              <textarea
                rows={3}
                required
                value={tstQuote}
                onChange={(e) => setTstQuote(e.target.value)}
                placeholder="Tulis kesan atau cerita singkat mereka saat memakai Cheezu..."
                className="px-3.5 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
              />
            </label>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md">Foto Dokumentasi *</span>
              <div className="rounded-xl border-2 border-dashed border-caramel-brown bg-warm-cream overflow-hidden aspect-[4/3] flex items-center justify-center">
                {tstDataUrl ? (
                  <img
                    src={tstDataUrl}
                    alt="Preview foto testimoni"
                    width={400}
                    height={300}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-body text-body-sm text-on-surface-variant px-4 text-center">
                    Pilih foto momen pengguna (JPG/PNG/WEBP, maks 4 MB)
                  </span>
                )}
              </div>
              <label className="cheezu-press self-start cursor-pointer px-4 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm">
                <span>{tstDataUrl ? 'Ganti Foto' : 'Unggah Foto Dokumentasi'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleTstFile(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingTst}
              className="cheezu-press min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg disabled:opacity-60"
            >
              {savingTst ? 'Menyimpan...' : 'Tambahkan ke Galeri'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Daftar Galeri &amp; Testimoni ({testimonials.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              {testimonials.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border-2 border-caramel-brown bg-warm-cream p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex flex-col gap-2">
                    <div className="relative rounded-lg overflow-hidden border border-caramel-brown aspect-[4/3] bg-butter-white">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        width={320}
                        height={240}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-butter-white/95 border border-caramel-brown font-label text-[10px]">
                        {item.category}
                      </span>
                    </div>
                    <div>
                      <p className="font-title text-title-sm text-caramel-brown">{item.name}</p>
                      <p className="font-label text-[11px] text-on-surface-variant">
                        {item.eventLabel}
                      </p>
                      <p className="font-body text-body-sm text-caramel-brown mt-1 line-clamp-3">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-caramel-brown/20">
                    <button
                      type="button"
                      onClick={() => void handleToggleTestimonialActive(item)}
                      className={`cheezu-press px-3 py-1 rounded-full border border-caramel-brown font-label text-[11px] ${
                        item.isActive ? 'bg-matcha-green text-on-secondary' : 'bg-butter-white'
                      }`}
                    >
                      {item.isActive ? 'Tampil' : 'Disembunyikan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTestimonial(item.id)}
                      className="cheezu-press px-3 py-1 rounded-full bg-error-container border border-caramel-brown font-label text-[11px] text-on-error-container"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================== SUB-TAB 3: LANDING PAGE & CAMPAIGN ==================== */}
      {subTab === 'landing' && (
        <form
          onSubmit={handleSaveLanding}
          className="max-w-3xl bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-lg"
        >
          <div>
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Pengaturan Hero, Promo &amp; Campaign Landing Page
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Untuk mengatur harga paket Wedding &amp; Event serta harga QRIS lainnya, gunakan menu Payments.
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

          <div className="flex flex-col gap-2">
            <h3 className="font-title text-title-sm text-caramel-brown border-b border-outline-variant pb-1">
              2. Frame Unggulan di Landing Page
            </h3>
            <div className="flex flex-wrap gap-2">
              {framesCatalog.map((f) => {
                const active = landingConfig.featuredFrameIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleToggleFeaturedFrame(f.id)}
                    className={`cheezu-press px-3 py-1.5 rounded-full border-2 border-caramel-brown font-label text-label-sm ${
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
                3. Campaign Musiman (Ramadhan / Lebaran / Natal / Wisuda)
              </h3>
              <label className="inline-flex items-center gap-2 font-label text-label-md">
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
                  className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Tag Kategori</span>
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
                  aria-label={c.label}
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
            className="cheezu-press min-h-[44px] self-start inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg"
          >
            <span>{savingLanding ? 'Menyimpan...' : 'Simpan Konten Landing'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
