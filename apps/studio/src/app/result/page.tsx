'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  COLOR_FILTERS,
  composePhotoStrip,
  exportInstagramStory,
  formatRupiah,
  getDefaultSlotsForLayout,
  getFramePatternCss,
  getReadableTextColor,
} from '@cheezu/image-engine';
import { StickerSvg } from '@cheezu/ui-kit';
import { BackgroundPicker, useBackgroundOptions } from '@/components/BackgroundPicker';
import { GalleryQrModal } from '@/components/GalleryQrModal';
import { QrisModal } from '@/components/QrisModal';
import {
  parseDroppedSticker,
  StickerInspector,
  StickerPaletteGrid,
  StickerStageLayer,
} from '@/components/StickerEditor';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import {
  confirmDemoQrisPayment,
  createBackendSession,
  createQrisCharge,
  DEFAULT_PRICING_CONFIG,
  fetchBackendSession,
  fetchCmsStickers,
  fetchPricingConfig,
  uploadArTarget,
  uploadArVideo,
  uploadComposedPhoto,
  type BackendSession,
  type CmsStickerAsset,
  type QrisTransactionResponse,
} from '@/lib/api';
import { applyBackground, prewarmBackgroundCutout } from '@/lib/background';

const FILTER_CATEGORIES = [
  'Semua',
  'Natural & Cerah',
  'Warm & Aesthetic',
  'Vintage & Mono',
] as const;

function ResultEditInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const querySessionId = searchParams.get('session') ?? '';
  const {
    sessionId,
    setSessionId,
    layout,
    frame,
    slots,
    backgroundBaked,
    resetSlots,
    filterId,
    setFilterId,
    proEffects,
    setProEffects,
    customBgHex,
    customPattern,
    customFooterText,
    stickers,
    addSticker,
    updateStickerPosition,
    updateStickerTransform,
    removeSticker,
    clearStickers,
    watermarkRemoved,
    setWatermarkRemoved,
    paidFrames,
  } = useStudio();

  const stripRef = useRef<HTMLDivElement | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [selectedStickerUid, setSelectedStickerUid] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] =
    useState<(typeof FILTER_CATEGORIES)[number]>('Semua');
  const [cmsStickers, setCmsStickers] = useState<CmsStickerAsset[]>([]);
  const [exporting, setExporting] = useState<'download' | 'story' | null>(null);
  const [qrisTx, setQrisTx] = useState<QrisTransactionResponse | null>(null);
  const [qrisLoading, setQrisLoading] = useState(false);
  const [watermarkPrice, setWatermarkPrice] = useState<number>(
    DEFAULT_PRICING_CONFIG.watermarkRemovalPrice
  );
  const [savedGallerySession, setSavedGallerySession] = useState<BackendSession | null>(null);
  const [savedStripUrl, setSavedStripUrl] = useState<string | null>(null);
  const [sharingLink, setSharingLink] = useState(false);
  const [galleryQrUrl, setGalleryQrUrl] = useState<string | null>(null);
  const bgOptions = useBackgroundOptions();
  const [bgId, setBgId] = useState<string | null>(null);
  const [bgPhotos, setBgPhotos] = useState<Record<number, string>>({});
  const [bgBusy, setBgBusy] = useState(false);
  const [bgProgress, setBgProgress] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'filters' | 'bg' | 'stickers' | 'actions'>('filters');
  const [mobilePreviewExpanded, setMobilePreviewExpanded] = useState(false);
  const [arPrice, setArPrice] = useState(10000);
  const [arUpsellModalEnabled, setArUpsellModalEnabled] = useState(true);
  const [arPromoAction, setArPromoAction] = useState<'download' | 'story' | null>(null);
  const arPromoShownRef = useRef(false);
  const [arEnabled, setArEnabled] = useState(false);
  const [arBusy, setArBusy] = useState(false);
  const [arTargetReady, setArTargetReady] = useState(false);
  const [arProgress, setArProgress] = useState<number | null>(null);
  const [arQrisTx, setArQrisTx] = useState<QrisTransactionResponse | null>(null);
  const arInputRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<string | null>(null);

  const hasCapturedSlots = slots.some(Boolean);
  const activeSessionId = querySessionId || sessionId || '';

  useEffect(() => {
    prewarmBackgroundCutout();
    void fetchCmsStickers().then(setCmsStickers);
    void fetchPricingConfig().then((cfg) => {
      setWatermarkPrice(cfg.watermarkRemovalPrice);
      setArPrice(cfg.arLivePhotoPrice);
      setArUpsellModalEnabled(cfg.arUpsellModalEnabled !== false);
    });
  }, []);

  // Restore saved digital gallery when visitor returns via /result?session=<id> or browser history
  useEffect(() => {
    const targetId = querySessionId || (!hasCapturedSlots ? sessionId : null);
    if (!targetId || targetId.startsWith('local-')) return;
    void fetchBackendSession(targetId).then((fetched) => {
      if (!fetched) return;
      setSavedGallerySession(fetched);
      if (fetched.watermarkFree) setWatermarkRemoved(true);
      if (fetched.arEnabled) setArEnabled(true);
      if (fetched.arTargetUrl) setArTargetReady(true);
      const composed = fetched.photoAssets?.find((a) => a.composedUrl)?.composedUrl ??
        fetched.photoAssets?.[0]?.rawUrl ??
        null;
      if (composed) setSavedStripUrl(composed);
      if (querySessionId && querySessionId !== sessionId) {
        setSessionId(querySessionId);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [querySessionId, hasCapturedSlots]);

  useEffect(() => {
    if (!arPromoAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setArPromoAction(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [arPromoAction]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  // Cut the person out of every captured photo and place them on the chosen background (with per-slot progress)
  useEffect(() => {
    const bg = bgOptions.find((o) => o.id === bgId);
    if (!bg || backgroundBaked || !slots.some(Boolean)) {
      setBgPhotos({});
      setBgBusy(false);
      setBgProgress(null);
      return;
    }
    let cancelled = false;

    async function processAll() {
      if (!bg) return;
      const targets = slots
        .map((src, i) => (src ? { idx: i, src } : null))
        .filter((item): item is { idx: number; src: string } => item !== null);
      setBgBusy(true);
      setBgProgress(`Memotong 0/${targets.length}...`);

      try {
        const nextMap: Record<number, string> = {};
        for (let step = 0; step < targets.length; step++) {
          if (cancelled) return;
          const { idx, src } = targets[step];
          setBgProgress(`Memotong ${step + 1}/${targets.length}...`);
          await new Promise((r) => window.setTimeout(r, 0));
          const output = await applyBackground(src, bg.imageUrl);
          if (cancelled) return;
          nextMap[idx] = output;
          setBgPhotos({ ...nextMap });
        }
      } catch {
        if (cancelled) return;
        setBgId(null);
        showToast('Gagal memotong background. Coba lagi atau pilih Asli.');
      } finally {
        if (!cancelled) {
          setBgBusy(false);
          setBgProgress(null);
        }
      }
    }

    void processAll();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgId, slots, bgOptions, backgroundBaked]);

  const slotCount = frame.overlayUrl ? (frame.slotCount ?? slots.length) : slots.length;
  const effectivePhotos = Array.from({ length: slotCount }, (_, idx) => {
    return bgPhotos[idx] ?? slots[idx] ?? DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length];
  });

  const activeFilter = COLOR_FILTERS.find((f) => f.id === filterId) ?? COLOR_FILTERS[0];
  const visibleFilters =
    filterCategory === 'Semua'
      ? COLOR_FILTERS
      : COLOR_FILTERS.filter((f) => f.category === filterCategory);

  const isPremiumUnlocked = frame.isPremium && Boolean(paidFrames[frame.id]);
  const showWatermark = !watermarkRemoved && !isPremiumUnlocked;
  const activeBgHex = customBgHex ?? frame.frameBgHex;
  const activeTextHex = customBgHex ? getReadableTextColor(activeBgHex) : frame.textColorHex;

  const canvaSlots =
    frame.slots && frame.slots.length > 0
      ? frame.slots
      : getDefaultSlotsForLayout(frame.layoutType ?? layout);
  const canvaAspect = (frame.canvasWidth ?? 600) / Math.max(1, frame.canvasHeight ?? 1800);

  const combinedPreviewCssFilter = [
    activeFilter.cssFilter !== 'none' ? activeFilter.cssFilter : '',
    proEffects.skinSmooth ? 'brightness(1.04) contrast(0.95) saturate(1.02)' : '',
    proEffects.bloomGlow ? 'brightness(1.06)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const selectedSticker = stickers.find((s) => s.uid === selectedStickerUid) ?? null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingUid || !stripRef.current) return;
    const rect = stripRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    updateStickerPosition(draggingUid, x, y);
  };

  const buildComposedUrl = () =>
    composePhotoStrip({
      photos: effectivePhotos,
      layout,
      theme: frame,
      filterId,
      stickers,
      showWatermark,
      proEffects,
      customBgHex: customBgHex ?? undefined,
      customPattern,
      customFooterText: customFooterText || undefined,
    });

  const ensureSavedGalleryUrl = async (dataUrl?: string): Promise<string | null> => {
    let targetId = activeSessionId;
    if (!targetId || targetId.startsWith('local-')) {
      const created = await createBackendSession(layout, frame.id);
      targetId = created.id;
      setSessionId(created.id);
    }
    if (dataUrl && !targetId.startsWith('local-')) {
      const up = await uploadComposedPhoto(targetId, dataUrl);
      if (up?.composedUrl) setSavedStripUrl(up.composedUrl);
    }
    if (typeof window !== 'undefined' && targetId && !targetId.startsWith('local-')) {
      window.history.replaceState(null, '', `/result?session=${encodeURIComponent(targetId)}`);
    }
    return targetId && !targetId.startsWith('local-')
      ? `${window.location.origin}/result?session=${encodeURIComponent(targetId)}`
      : null;
  };

  const executeDownload = async () => {
    setExporting('download');
    try {
      const dataUrl = !hasCapturedSlots && savedStripUrl ? savedStripUrl : await buildComposedUrl();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `cheezu-${frame.id}-${layout}.png`;
      link.click();
      if (hasCapturedSlots) {
        await ensureSavedGalleryUrl(dataUrl);
      }
      showToast('Foto resolusi tinggi berhasil diunduh!');
    } finally {
      setExporting(null);
    }
  };

  const handleDownload = async () => {
    if (arUpsellModalEnabled && !arPromoShownRef.current && !arEnabled && hasCapturedSlots && !arBusy) {
      arPromoShownRef.current = true;
      setArPromoAction('download');
      return;
    }
    await executeDownload();
  };

  const closeGalleryQr = useCallback(() => setGalleryQrUrl(null), []);

  const handleCopyGalleryLink = async (showQr = false) => {
    setSharingLink(true);
    try {
      const dataUrl = !hasCapturedSlots && savedStripUrl ? savedStripUrl : await buildComposedUrl();
      const shareUrl = await ensureSavedGalleryUrl(hasCapturedSlots ? dataUrl : undefined);
      if (!shareUrl) {
        showToast('Link sesi lokal belum tersedia di mode offline.');
        return;
      }
      if (showQr) {
        setGalleryQrUrl(shareUrl);
        return;
      }
      await navigator.clipboard?.writeText(shareUrl);
      showToast('Link galeri 15 hari disalin! Bisa dibuka ulang kapan saja.');
    } catch {
      showToast('Link galeri siap di address bar browser.');
    } finally {
      setSharingLink(false);
    }
  };

  const executeShareStory = async () => {
    setExporting('story');
    try {
      const stripDataUrl = !hasCapturedSlots && savedStripUrl ? savedStripUrl : await buildComposedUrl();
      if (hasCapturedSlots) {
        await ensureSavedGalleryUrl(stripDataUrl);
      }
      const storyDataUrl = await exportInstagramStory(stripDataUrl);

      if (typeof navigator !== 'undefined' && navigator.canShare) {
        const res = await fetch(storyDataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'cheezu-story-9x16.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Cheezu Studio Online',
            text: 'Hai, Cheezu! Your Cute Moment Starts Here',
          });
          return;
        }
      }

      const link = document.createElement('a');
      link.href = storyDataUrl;
      link.download = `cheezu-stories-9x16.png`;
      link.click();
      showToast('Format Stories 9:16 siap dibagikan!');
    } catch {
      // User dismissed share sheet cleanly
    } finally {
      setExporting(null);
    }
  };

  const handleShareStory = async () => {
    if (arUpsellModalEnabled && !arPromoShownRef.current && !arEnabled && hasCapturedSlots && !arBusy) {
      arPromoShownRef.current = true;
      setArPromoAction('story');
      return;
    }
    await executeShareStory();
  };

  const handleArVideoPicked = async (file: File | undefined) => {
    if (arInputRef.current) arInputRef.current.value = '';
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) {
      showToast('Video terlalu besar. Maksimal 40 MB.');
      return;
    }
    setArBusy(true);
    try {
      const seconds = await new Promise<number>((resolve, reject) => {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        const objectUrl = URL.createObjectURL(file);
        probe.onloadedmetadata = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(probe.duration);
        };
        probe.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('unreadable'));
        };
        probe.src = objectUrl;
      }).catch(() => NaN);
      if (!(seconds >= 5 && seconds <= 15)) {
        showToast(
          Number.isNaN(seconds)
            ? 'Video tidak bisa dibaca. Coba format MP4.'
            : 'Durasi video harus 5 sampai 15 detik.'
        );
        return;
      }
      const dataUrl = !hasCapturedSlots && savedStripUrl ? savedStripUrl : await buildComposedUrl();
      const galleryUrl = await ensureSavedGalleryUrl(hasCapturedSlots ? dataUrl : undefined);
      const arSessionId = galleryUrl && new URL(galleryUrl).searchParams.get('session');
      if (!arSessionId) {
        showToast('Video AR butuh koneksi ke server. Coba lagi saat online.');
        return;
      }
      if (!(await uploadArVideo(arSessionId, file))) {
        showToast('Gagal mengunggah video. Coba lagi.');
        return;
      }
      setArQrisTx(await createQrisCharge({ sessionId: arSessionId, purpose: 'AR_LIVE_PHOTO' }));
    } finally {
      setArBusy(false);
    }
  };

  /** Compiles the printed strip into a MindAR target (.mind) in the browser and stores it on the session. */
  const prepareArTarget = async (arSessionId: string) => {
    setArBusy(true);
    setArProgress(0);
    try {
      const src = !hasCapturedSlots && savedStripUrl ? savedStripUrl : await buildComposedUrl();
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('image'));
        img.src = src;
      });
      const mindarUrl = '/vendor/mindar/mindar-image.prod.js';
      const { Compiler } = (await import(/* webpackIgnore: true */ mindarUrl)) as {
        Compiler: new () => {
          compileImageTargets: (imgs: HTMLImageElement[], onProgress: (p: number) => void) => Promise<unknown>;
          exportData: () => Promise<ArrayBuffer>;
        };
      };
      const compiler = new Compiler();
      await compiler.compileImageTargets([img], (p) => setArProgress(Math.round(p)));
      if (!(await uploadArTarget(arSessionId, await compiler.exportData()))) throw new Error('upload');
      setArTargetReady(true);
      showToast('Target AR siap! Foto cetak bisa discan.');
    } catch {
      showToast('Gagal menyiapkan target AR. Coba lagi.');
    } finally {
      setArBusy(false);
      setArProgress(null);
    }
  };

  const handleConfirmArQris = async () => {
    if (!arQrisTx) return;
    setArBusy(true);
    try {
      await confirmDemoQrisPayment(arQrisTx.orderId);
      setArEnabled(true);
      const paidSessionId = arQrisTx.sessionId;
      setArQrisTx(null);
      showToast('Video AR tersimpan untuk foto ini!');
      setArBusy(false);
      await prepareArTarget(paidSessionId);
    } finally {
      setArBusy(false);
    }
  };

  const handleOpenWatermarkQris = async () => {
    setQrisLoading(true);
    try {
      let activeSessionId = sessionId;
      if (!activeSessionId) {
        const created = await createBackendSession(layout, frame.id);
        activeSessionId = created.id;
        setSessionId(created.id);
      }
      const tx = await createQrisCharge({
        sessionId: activeSessionId,
        purpose: 'WATERMARK_REMOVAL',
      });
      setQrisTx(tx);
    } finally {
      setQrisLoading(false);
    }
  };

  const handleConfirmWatermarkQris = async () => {
    if (!qrisTx) return;
    setQrisLoading(true);
    try {
      await confirmDemoQrisPayment(qrisTx.orderId);
      setWatermarkRemoved(true);
      setQrisTx(null);
      showToast('Watermark berhasil dihapus!');
    } finally {
      setQrisLoading(false);
    }
  };

  const handleStartNew = () => {
    resetSlots();
    setSessionId(null);
    router.push('/select');
  };

  const renderStickersLayer = () => (
    <StickerStageLayer
      stickers={stickers}
      selectedUid={selectedStickerUid}
      onSelect={setSelectedStickerUid}
      onStartDrag={setDraggingUid}
      onRemove={removeSticker}
      sizeClass="w-10 h-10"
    />
  );

  const handleDropStickerOnPreview = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = parseDroppedSticker(e, stripRef.current);
    if (dropped) {
      addSticker(dropped.payload, { x: dropped.x, y: dropped.y });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Top Celebratory Banner (compact on mobile so preview & tabs fit without scrolling) */}
      <header className="w-full max-w-[1200px] mx-auto px-page-margin pt-gutter-sm lg:pt-gutter-lg pb-gutter-xs lg:pb-gutter-sm flex items-center justify-center">
        <div className="inline-flex items-center gap-gutter-sm lg:gap-gutter-md">
          <div className="-rotate-12 shrink-0 hidden sm:block">
            <StickerSvg id="daisy" className="w-9 h-9 lg:w-10 lg:h-10" />
          </div>

          <div className="inline-flex items-center gap-2 px-4 lg:px-6 py-1.5 lg:py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5]">
            <span className="material-symbols-outlined text-[18px] lg:text-[20px]" aria-hidden="true">
              celebration
            </span>
            <h1 className="font-headline text-title-md lg:text-headline-md">Foto Kamu Sudah Jadi!</h1>
          </div>

          <div className="rotate-12 shrink-0 hidden sm:block">
            <StickerSvg id="daisy" className="w-9 h-9 lg:w-10 lg:h-10" />
          </div>
        </div>
      </header>

      {/* Main Two-Column Layout */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-page-margin py-gutter-sm lg:py-gutter-md pb-24 lg:pb-section">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-xl items-start">
          {/* Left Column (5 of 12 cols): Live Interactive Strip Preview (Compact & sticky on mobile) */}
          <section
            aria-label="Pratinjau Strip Foto"
            className="lg:col-span-5 lg:sticky lg:top-4 flex flex-col items-center gap-2 lg:gap-gutter-md bg-butter-white/80 lg:bg-transparent border-2 lg:border-0 border-caramel-brown rounded-xl p-2.5 lg:p-0"
          >
            <div className="w-full flex items-center justify-between gap-2 lg:hidden">
              <span className="font-label text-[11px] text-on-surface-variant">
                {bgBusy ? bgProgress || 'Memotong background...' : 'Ketuk & seret stiker di foto'}
              </span>
              <button
                type="button"
                onClick={() => setMobilePreviewExpanded((v) => !v)}
                className="px-2.5 py-0.5 rounded-full bg-warm-cream border border-caramel-brown font-label text-[11px]"
              >
                {mobilePreviewExpanded ? 'Perkecil' : 'Perbesar'}
              </button>
            </div>
            {!hasCapturedSlots && savedStripUrl ? (
              <div
                className={`${
                  mobilePreviewExpanded ? 'w-72' : 'w-44'
                } lg:w-full lg:max-w-[400px] border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] overflow-hidden bg-butter-white p-2 flex flex-col gap-2 transition-[width] duration-200`}
              >
                <img
                  src={savedStripUrl}
                  alt="Hasil foto sesi tersimpan"
                  width={480}
                  height={1200}
                  className="w-full h-auto rounded-lg object-contain"
                />
                {savedGallerySession?.expiresAt && (
                  <p className="font-label text-[11px] text-center text-on-surface-variant tabular-nums">
                    Galeri sesi aktif sampai{' '}
                    {new Date(savedGallerySession.expiresAt).toLocaleDateString('id-ID')}
                  </p>
                )}
              </div>
            ) : frame.overlayUrl ? (
              <div
                ref={stripRef}
                onPointerMove={handlePointerMove}
                onPointerUp={() => setDraggingUid(null)}
                onPointerLeave={() => setDraggingUid(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropStickerOnPreview}
                className={`relative ${
                  canvaAspect >= 0.9
                    ? `${mobilePreviewExpanded ? 'w-full max-w-[360px]' : 'w-56'} lg:w-full lg:max-w-[440px]`
                    : canvaAspect >= 0.58
                      ? `${mobilePreviewExpanded ? 'w-72' : 'w-44'} lg:w-80`
                      : `${mobilePreviewExpanded ? 'w-64' : 'w-32'} lg:w-72`
                } border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] overflow-hidden bg-butter-white select-none touch-none transition-[width] duration-200`}
                style={{
                  aspectRatio: `${frame.canvasWidth ?? 600} / ${frame.canvasHeight ?? 1800}`,
                }}
              >
                {canvaSlots.slice(0, slotCount).map((slot, idx) => (
                  <img
                    key={idx}
                    src={effectivePhotos[idx % effectivePhotos.length]}
                    alt={`Potret ${idx + 1}`}
                    draggable={false}
                    className="absolute object-cover"
                    style={{
                      left: `${slot.x * 100}%`,
                      top: `${slot.y * 100}%`,
                      width: `${slot.width * 100}%`,
                      height: `${slot.height * 100}%`,
                      transform: `rotate(${slot.rotationDeg ?? 0}deg)`,
                      filter: combinedPreviewCssFilter || 'none',
                    }}
                  />
                ))}
                <img
                  src={frame.overlayUrl}
                  alt={frame.name}
                  draggable={false}
                  className="pointer-events-none relative z-10 w-full h-full object-contain"
                />
                {proEffects.vignette && (
                  <div
                    className="pointer-events-none absolute inset-0 z-10"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(0,0,0,0) 45%, rgba(34,22,16,0.34) 100%)',
                    }}
                  />
                )}
                {renderStickersLayer()}
                {bgBusy && (
                  <div className="pointer-events-none absolute inset-0 z-30 bg-warm-cream/80 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
                    <span className="material-symbols-outlined text-[24px] text-caramel-brown animate-spin" aria-hidden="true">
                      progress_activity
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-butter-white border border-caramel-brown font-label text-[11px] text-caramel-brown">
                      {bgProgress || 'Memotong background...'}
                    </span>
                  </div>
                )}
                {showWatermark && (
                  <span className="pointer-events-none absolute bottom-2 right-3 z-20 font-display text-label-sm text-caramel-brown/80 bg-butter-white/70 px-2 py-0.5 rounded-full">
                    cheezu · studio.cheezu.id
                  </span>
                )}
              </div>
            ) : (
              <div
                ref={stripRef}
                onPointerMove={handlePointerMove}
                onPointerUp={() => setDraggingUid(null)}
                onPointerLeave={() => setDraggingUid(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropStickerOnPreview}
                className={`relative border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-2 lg:p-gutter-md flex flex-col gap-1.5 lg:gap-gutter-sm select-none touch-none overflow-hidden transition-[width] duration-200 ${
                  layout === 'horizontal'
                    ? 'w-full max-w-[340px] lg:max-w-[420px]'
                    : layout === '1x1-landscape' || layout === 'grid-2x2' || layout === 'grid-2x3'
                      ? `${mobilePreviewExpanded ? 'w-64' : 'w-48'} lg:w-full lg:max-w-[340px]`
                      : layout === '1x1-portrait'
                        ? `${mobilePreviewExpanded ? 'w-64' : 'w-40'} lg:w-72`
                        : `${mobilePreviewExpanded ? 'w-64' : 'w-32'} lg:w-72`
                }`}
                style={getFramePatternCss(activeBgHex, customPattern)}
              >
                {renderStickersLayer()}
                {bgBusy && (
                  <div className="pointer-events-none absolute inset-0 z-30 bg-warm-cream/80 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
                    <span className="material-symbols-outlined text-[24px] text-caramel-brown animate-spin" aria-hidden="true">
                      progress_activity
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-butter-white border border-caramel-brown font-label text-[11px] text-caramel-brown">
                      {bgProgress || 'Memotong background...'}
                    </span>
                  </div>
                )}

                <div
                  className="relative border-2 border-caramel-brown rounded-lg p-1.5 lg:p-2 overflow-hidden"
                  style={{ backgroundColor: frame.innerBgHex }}
                >
                  <div
                    className={
                      layout === 'horizontal'
                        ? 'grid grid-cols-4 gap-1.5'
                        : layout === 'grid-2x2' || layout === 'grid-2x3'
                          ? 'grid grid-cols-2 gap-1.5 lg:gap-2'
                          : 'flex flex-col gap-1.5 lg:gap-2'
                    }
                  >
                    {effectivePhotos.map((src, idx) => (
                      <img
                        key={idx}
                        src={src}
                        alt={`Potret teman ${idx + 1}`}
                        draggable={false}
                        className={`w-full object-cover rounded-sm border border-caramel-brown lg:border-2 bg-butter-white ${
                          layout === 'horizontal' || layout === '1x1-portrait'
                            ? 'aspect-[3/4]'
                            : 'aspect-[4/3]'
                        }`}
                        style={{ filter: combinedPreviewCssFilter || 'none' }}
                      />
                    ))}
                  </div>
                  {proEffects.vignette && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(0,0,0,0) 48%, rgba(34,22,16,0.34) 100%)',
                      }}
                    />
                  )}
                </div>

                {/* Footer / Watermark Row */}
                <div className="flex items-center justify-between px-1 pt-0.5 lg:pt-1">
                  <span className="font-display text-[11px] lg:text-title-sm truncate" style={{ color: activeTextHex }}>
                    {customFooterText.trim() || (showWatermark ? 'cheezu' : frame.footerLabel)}
                  </span>
                  <span className="font-label text-[10px] lg:text-label-sm shrink-0" style={{ color: activeTextHex }}>
                    {showWatermark ? 'studio.cheezu.id' : frame.footerRight}
                  </span>
                </div>
              </div>
            )}

            <p className="hidden lg:block font-body text-body-sm text-on-surface-variant text-center">
              {showWatermark
                ? 'Versi gratis: ber-watermark Cheezu (seret stiker untuk atur posisi)'
                : 'Versi bebas watermark, siap diunduh resolusi penuh!'}
            </p>
          </section>

          {/* Right Column (7 of 12 cols) */}
          <section aria-label="Edit Cepat dan Unduh" className="lg:col-span-7 flex flex-col gap-gutter-md lg:gap-gutter-lg">
            {/* Mobile Compact Editor Mode Tabs (< lg) — eliminates endless scrolling on phones */}
            <div
              className={`lg:hidden grid gap-1.5 bg-butter-white border-2 border-caramel-brown rounded-xl p-1.5 ${
                hasCapturedSlots && !backgroundBaked ? 'grid-cols-4' : 'grid-cols-3'
              }`}
            >
              {(
                [
                  { id: 'filters', label: 'Filter', icon: 'tune', show: true },
                  {
                    id: 'bg',
                    label: 'Bg',
                    icon: 'wallpaper',
                    show: hasCapturedSlots && !backgroundBaked,
                  },
                  { id: 'stickers', label: `Stiker (${stickers.length})`, icon: 'sentiment_satisfied', show: true },
                  { id: 'actions', label: 'Simpan', icon: 'qr_code_2', show: true },
                ] as const
              )
                .filter((tab) => tab.show)
                .map((tab) => {
                const active = mobileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileTab(tab.id)}
                    className={`cheezu-press py-2 px-1.5 rounded-lg border font-label text-[11px] flex flex-col items-center justify-center gap-0.5 ${
                      active
                        ? 'bg-cheddar-yellow text-on-primary border-caramel-brown'
                        : 'bg-warm-cream text-caramel-brown border-transparent'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {tab.icon}
                    </span>
                    <span className="truncate max-w-full">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {hasCapturedSlots && !backgroundBaked && (
              <div
                className={`${
                  mobileTab === 'bg' ? 'block' : 'hidden lg:block'
                } bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md lg:p-gutter-lg`}
              >
                <BackgroundPicker
                  options={bgOptions}
                  value={bgId}
                  onChange={setBgId}
                  busy={bgBusy}
                  progressLabel={bgProgress}
                />
              </div>
            )}

            {/* Quick Edit Card: Smartphone Filters, Pro Effects & Stiker */}
            <div
              className={`${
                mobileTab === 'filters' || mobileTab === 'stickers' ? 'flex' : 'hidden lg:flex'
              } bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md lg:p-gutter-lg flex-col gap-gutter-md lg:gap-gutter-lg`}
            >
              <div className="hidden lg:flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-caramel-brown">
                  Filter HP, Efek Pro &amp; Stiker
                </h2>
                <span className="px-3 py-1 rounded-full bg-surface-container text-caramel-brown border-2 border-caramel-brown font-label text-label-sm">
                  Edit Cepat
                </span>
              </div>

              {/* 9 Smartphone Filters with Category Pills */}
              <div className={`${mobileTab === 'filters' ? 'flex' : 'hidden lg:flex'} flex-col gap-gutter-sm`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-title text-title-sm text-caramel-brown">
                    Filter Populer Smartphone
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {FILTER_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFilterCategory(cat)}
                        className={`px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-label-sm ${
                          filterCategory === cat
                            ? 'bg-cheddar-yellow text-on-primary'
                            : 'bg-warm-cream text-caramel-brown'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex overflow-x-auto pb-1 gap-gutter-sm lg:grid lg:grid-cols-5 lg:overflow-visible">
                  {visibleFilters.map((item) => {
                    const active = filterId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        title={item.description}
                        onClick={() => setFilterId(item.id)}
                        className={`shrink-0 w-20 lg:w-auto cursor-pointer rounded-lg p-gutter-sm flex flex-col items-center gap-1.5 ${
                          active
                            ? 'bg-primary-container border-2 border-cheddar-yellow ring-2 ring-cheddar-yellow'
                            : 'bg-warm-cream border-2 border-caramel-brown hover:bg-surface-container'
                        }`}
                      >
                        <span
                          className="w-7 h-7 rounded-full border-2 border-caramel-brown"
                          style={{ backgroundColor: item.swatchHex }}
                          aria-hidden="true"
                        />
                        <span
                          className={`font-label text-label-sm text-center leading-tight ${
                            active ? 'text-on-primary-container' : 'text-caramel-brown'
                          }`}
                        >
                          {item.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pro Photographer Optics Toggles */}
              <div className={`${mobileTab === 'filters' ? 'flex' : 'hidden lg:flex'} flex-col gap-gutter-sm`}>
                <span className="font-title text-title-sm text-caramel-brown">
                  Sentuhan Fotografer Pro
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                  {(
                    [
                      { key: 'skinSmooth', label: 'Soft Skin', icon: 'face_retouching_natural' },
                      { key: 'bloomGlow', label: 'Pro-Mist Bloom', icon: 'flare' },
                      { key: 'vignette', label: 'Studio Vignette', icon: 'vignette' },
                      { key: 'filmGrain', label: 'Film Grain', icon: 'grain' },
                    ] as const
                  ).map((fx) => {
                    const active = proEffects[fx.key];
                    return (
                      <button
                        key={fx.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setProEffects((prev) => ({ ...prev, [fx.key]: !prev[fx.key] }))
                        }
                        className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border-2 font-label text-label-sm transition-colors ${
                          active
                            ? 'bg-primary-container border-cheddar-yellow text-on-primary-container'
                            : 'bg-warm-cream border-caramel-brown text-caramel-brown hover:bg-surface-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">{fx.icon}</span>
                        <span>{fx.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cute Draggable Stickers (Built-in + CMS Uploaded) */}
              <div className={`${mobileTab === 'stickers' ? 'flex' : 'hidden lg:flex'} flex-col gap-gutter-sm`}>
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-sm text-caramel-brown">
                    Stiker Cheezu (Klik untuk Tambah &amp; Seret)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {stickers.length} terpasang
                    </span>
                    {stickers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          clearStickers();
                          setSelectedStickerUid(null);
                        }}
                        className="font-label text-label-sm text-error underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <StickerPaletteGrid cmsStickers={cmsStickers} onPickSticker={addSticker} />

                {/* Selected Sticker Transform Inspector (Resize + Rotate) */}
                {selectedSticker && (
                  <StickerInspector
                    sticker={selectedSticker}
                    onUpdate={updateStickerTransform}
                    onRemove={(uid) => {
                      removeSticker(uid);
                      setSelectedStickerUid(null);
                    }}
                  />
                )}
              </div>
            </div>

            {/* Action Buttons Stack (Shown on desktop always, on mobile inside 'actions' tab) */}
            <div className={`${mobileTab === 'actions' ? 'flex' : 'hidden lg:flex'} flex-col gap-gutter-md`}>
              {/* Primary Download + Story Share Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleDownload}
                  className="cheezu-press w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    download
                  </span>
                  <span className="font-label text-label-lg">
                    {exporting === 'download' ? 'Memproses...' : 'Unduh Foto'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleShareStory}
                  className="cheezu-press w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    share
                  </span>
                  <span className="font-label text-label-lg">
                    {exporting === 'story' ? 'Menyiapkan...' : 'Stories (9:16)'}
                  </span>
                </button>
              </div>

              <input
                ref={arInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void handleArVideoPicked(e.target.files?.[0])}
              />

              {/* Highlight Feature Card: AR Live Photo */}
              <div className="bg-primary-container/75 border-2 border-caramel-brown rounded-xl shadow-[0_5px_0_#E6D8C5] p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-matcha-green text-on-secondary border border-caramel-brown font-label text-[11px]">
                      FITUR UNGGULAN
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-butter-white text-caramel-brown border border-caramel-brown font-label text-[11px] tabular-nums">
                      {arEnabled ? 'Aktif' : formatRupiah(arPrice)}
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-caramel-brown">
                    Hidupkan Fotomu dengan Video AR
                  </h3>
                  <p className="font-body text-body-sm text-caramel-brown/90">
                    Sisipkan video 5–15 detik ke foto ini. Saat foto cetak discan kamera HP, video kenangan langsung berputar!
                  </p>
                </div>

                {arEnabled && arTargetReady ? (
                  <a
                    href={`/ar/viewer.html?session=${encodeURIComponent(querySessionId || sessionId || '')}`}
                    className="cheezu-press shrink-0 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      view_in_ar
                    </span>
                    <span>Buka Scan AR</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={arBusy}
                    onClick={() =>
                      arEnabled
                        ? void prepareArTarget(querySessionId || sessionId || '')
                        : arInputRef.current?.click()
                    }
                    className="cheezu-press shrink-0 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] hover:bg-butter-white font-label text-label-md whitespace-nowrap disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      movie
                    </span>
                    <span>
                      {arProgress !== null
                        ? `Proses AR ${arProgress}%`
                        : arEnabled
                          ? 'Siapkan Target AR'
                          : arBusy
                            ? 'Mengunggah...'
                            : 'Tambah Video AR'}
                    </span>
                  </button>
                )}
              </div>

              {/* Compact Utility Row: Link 15 Hari, QR, Watermark, Foto Ulang, Sesi Baru */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={sharingLink}
                  onClick={() => void handleCopyGalleryLink()}
                  className="cheezu-press flex-1 min-w-[140px] min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown hover:bg-warm-cream font-label text-label-sm disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    link
                  </span>
                  <span>{sharingLink ? 'Menyimpan...' : 'Salin Link (15 Hari)'}</span>
                </button>

                <button
                  type="button"
                  disabled={sharingLink}
                  onClick={() => void handleCopyGalleryLink(true)}
                  className="cheezu-press min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown hover:bg-warm-cream font-label text-label-sm disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    qr_code_2
                  </span>
                  <span>QR Galeri</span>
                </button>

                {showWatermark && (
                  <button
                    type="button"
                    disabled={qrisLoading}
                    onClick={handleOpenWatermarkQris}
                    className="cheezu-press min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown hover:bg-cheddar-yellow font-label text-label-sm tabular-nums disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                      workspace_premium
                    </span>
                    <span>
                      {qrisLoading
                        ? 'QRIS...'
                        : watermarkPrice > 0
                          ? `Hapus Watermark · ${formatRupiah(watermarkPrice)}`
                          : 'Hapus Watermark'}
                    </span>
                  </button>
                )}

                <Link
                  href="/booth"
                  className="cheezu-press min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container font-label text-label-sm"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    photo_camera
                  </span>
                  <span>Foto Ulang</span>
                </Link>

                <button
                  type="button"
                  onClick={handleStartNew}
                  className="cheezu-press min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container font-label text-label-sm"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    refresh
                  </span>
                  <span>Sesi Baru</span>
                </button>
              </div>
            </div>

            {/* Bottom Promo Banner (hidden on mobile unless in actions tab to keep screen tidy) */}
            <Link
              href="/ldr"
              className={`${
                mobileTab === 'actions' ? 'flex' : 'hidden lg:flex'
              } cheezu-press cheezu-card-hover bg-cheddar-yellow text-on-primary border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-md items-center justify-between gap-gutter-md hover:bg-primary-container`}
            >
              <div className="flex items-center gap-gutter-md">
                <span
                  className="w-10 h-10 rounded-full bg-butter-white border-2 border-caramel-brown flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[22px] text-caramel-brown">group</span>
                </span>
                <span className="font-title text-title-md">Coba LDR Room - Foto Bareng Temanmu!</span>
              </div>
            </Link>
          </section>
        </div>
      </main>

      {/* Mobile Sticky Bottom Unduh & Share Bar (< lg) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-butter-white border-t-2 border-caramel-brown px-3 py-2 flex items-center gap-2 shadow-[0_-4px_0_#E6D8C5]">
        <button
          type="button"
          disabled={exporting !== null}
          onClick={handleDownload}
          className="cheezu-press flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            download
          </span>
          <span>{exporting === 'download' ? 'Memproses...' : 'Unduh Foto'}</span>
        </button>

        <button
          type="button"
          disabled={exporting !== null}
          onClick={handleShareStory}
          className="cheezu-press flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            share
          </span>
          <span>{exporting === 'story' ? 'Membuat...' : 'Story 9:16'}</span>
        </button>
      </div>

      <GalleryQrModal url={galleryQrUrl} onClose={closeGalleryQr} />

      {/* Pre-Download Persuasive AR Promo Modal (Toggleable in Admin -> Payments & Harga) */}
      {arPromoAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ar-promo-modal-title"
          className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-4"
        >
          <div className="cheezu-modal-panel w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_8px_0_#4A3B32] p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="self-start px-3 py-0.5 rounded-full bg-matcha-green text-on-secondary border border-caramel-brown font-label text-[11px]">
                  FITUR SPESIAL · AR LIVE PHOTO
                </span>
                <h2 id="ar-promo-modal-title" className="font-headline text-headline-md text-caramel-brown leading-tight">
                  Bikin Fotomu Bisa Bergerak &amp; Bersuara!
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setArPromoAction(null)}
                aria-label="Tutup promosi AR"
                className="w-8 h-8 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center hover:bg-surface-container shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-2 font-body text-body-sm text-caramel-brown">
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-cheddar-yellow shrink-0" aria-hidden="true">
                  movie
                </span>
                <span>Tambahkan video pendek <strong>5–15 detik</strong> ke dalam foto ini.</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-matcha-green shrink-0" aria-hidden="true">
                  view_in_ar
                </span>
                <span>Cukup scan foto cetak pakai browser HP (tanpa instal aplikasi), video &amp; suara langsung berputar di atas kertas.</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-strawberry-pink shrink-0" aria-hidden="true">
                  favorite
                </span>
                <span>Cocok banget untuk kado, ucapan ulang tahun, atau kenangan bareng orang tersayang.</span>
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setArPromoAction(null);
                  arInputRef.current?.click();
                }}
                className="cheezu-press w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container font-label text-label-lg"
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  movie
                </span>
                <span>Tambah Video AR ({formatRupiah(arPrice)})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const action = arPromoAction;
                  setArPromoAction(null);
                  if (action === 'story') {
                    void executeShareStory();
                  } else {
                    void executeDownload();
                  }
                }}
                className="cheezu-press w-full min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container font-label text-label-md"
              >
                {arPromoAction === 'story' ? 'Nanti Saja, Lanjut Share Stories' : 'Nanti Saja, Unduh Biasa'}
              </button>
            </div>
          </div>
        </div>
      )}

      <QrisModal
        tx={arQrisTx}
        title={`Video AR: ${formatRupiah(arQrisTx?.amount ?? arPrice)}`}
        titleId="ar-qris-modal-title"
        midtransHint="Scan QRIS untuk menyimpan video AR pada foto ini."
        demoHint="Mode demo lokal aktif (konfirmasi untuk menyimpan video AR)."
        loading={arBusy}
        confirmLabel="Konfirmasi Bayar (Demo)"
        qrSizeClass="w-36 h-36"
        onClose={() => setArQrisTx(null)}
        onConfirm={handleConfirmArQris}
      />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="cheezu-toast pointer-events-auto px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-md"
          >
            {toast}
          </div>
        </div>
      )}

      <QrisModal
        tx={qrisTx}
        title={`Hapus Watermark: ${formatRupiah(qrisTx?.amount ?? watermarkPrice)}`}
        titleId="qris-modal-title"
        midtransHint="Scan QRIS untuk menghapus watermark Cheezu secara otomatis."
        demoHint="Mode demo lokal aktif (konfirmasi untuk hapus watermark)."
        loading={qrisLoading}
        confirmLabel="Konfirmasi Bayar (Demo)"
        qrSizeClass="w-36 h-36"
        onClose={() => setQrisTx(null)}
        onConfirm={handleConfirmWatermarkQris}
      />
    </div>
  );
}

export default function ResultEditPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-warm-cream flex items-center justify-center font-label text-label-lg text-caramel-brown">
          Memuat hasil sesi Cheezu...
        </div>
      }
    >
      <ResultEditInner />
    </Suspense>
  );
}
