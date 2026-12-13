'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  COLOR_FILTERS,
  composePhotoStrip,
  exportInstagramStory,
  getDefaultSlotsForLayout,
  getFramePatternCss,
  getReadableTextColor,
  type PlacedSticker,
} from '@cheezu/image-engine';
import { QrisGraphic, STICKER_DEFINITIONS, StickerSvg } from '@cheezu/ui-kit';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import {
  confirmDemoQrisPayment,
  createBackendSession,
  createQrisCharge,
  fetchCmsStickers,
  uploadComposedPhoto,
  type CmsStickerAsset,
  type QrisTransactionResponse,
} from '@/lib/api';

const FILTER_CATEGORIES = [
  'Semua',
  'Natural & Cerah',
  'Warm & Aesthetic',
  'Vintage & Mono',
] as const;

export default function ResultEditPage() {
  const router = useRouter();
  const {
    sessionId,
    setSessionId,
    layout,
    frame,
    slots,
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
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void fetchCmsStickers().then(setCmsStickers);
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const slotCount = frame.overlayUrl ? (frame.slotCount ?? slots.length) : slots.length;
  const effectivePhotos = Array.from({ length: slotCount }, (_, idx) => {
    return slots[idx] ?? DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length];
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

  const handleDownload = async () => {
    setExporting('download');
    try {
      const dataUrl = await buildComposedUrl();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `cheezu-${frame.id}-${layout}.png`;
      link.click();
      if (sessionId) {
        void uploadComposedPhoto(sessionId, dataUrl);
      }
      showToast('Foto resolusi tinggi berhasil diunduh!');
    } finally {
      setExporting(null);
    }
  };

  const handleShareStory = async () => {
    setExporting('story');
    try {
      const stripDataUrl = await buildComposedUrl();
      const storyDataUrl = await exportInstagramStory(stripDataUrl);

      if (typeof navigator !== 'undefined' && navigator.canShare) {
        const res = await fetch(storyDataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'cheezu-story-9x16.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Cheezu Studio Online',
            text: 'Say Cheezu, Jepret, dan Hidupkan Momenmu!',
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
    router.push('/select');
  };

  const renderStickersLayer = () =>
    stickers.map((sticker) => {
      const isSelected = sticker.uid === selectedStickerUid;
      const scale = sticker.scale ?? 1;
      return (
        <div
          key={sticker.uid}
          onPointerDown={(e) => {
            e.preventDefault();
            setSelectedStickerUid(sticker.uid);
            setDraggingUid(sticker.uid);
          }}
          onDoubleClick={() => removeSticker(sticker.uid)}
          title="Seret untuk geser, klik untuk atur ukuran/putar, klik 2x untuk hapus"
          className={`absolute z-20 cursor-grab active:cursor-grabbing group ${
            isSelected ? 'ring-2 ring-cheddar-yellow rounded-lg bg-butter-white/25' : ''
          }`}
          style={{
            left: `${sticker.x * 100}%`,
            top: `${sticker.y * 100}%`,
            transform: `translate(-50%, -50%) rotate(${sticker.rotationDeg}deg) scale(${scale})`,
          }}
        >
          {sticker.imageUrl ? (
            <img
              src={sticker.imageUrl}
              alt="Stiker"
              draggable={false}
              className="w-10 h-10 object-contain drop-shadow-sm"
            />
          ) : sticker.stickerId ? (
            <StickerSvg id={sticker.stickerId} className="w-10 h-10 drop-shadow-sm" />
          ) : null}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeSticker(sticker.uid);
              if (isSelected) setSelectedStickerUid(null);
            }}
            aria-label="Hapus stiker"
            className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-caramel-brown text-butter-white text-[10px] flex items-center justify-center"
          >
            ×
          </button>
        </div>
      );
    });

  const handleDropStickerOnPreview = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-cheezu-sticker');
    if (!raw || !stripRef.current) return;
    try {
      const parsed = JSON.parse(raw) as {
        stickerId?: PlacedSticker['stickerId'];
        imageUrl?: string;
      };
      const rect = stripRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      addSticker(parsed, { x, y });
    } catch {
      // Ignore malformed drop payload
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Top Celebratory Banner */}
      <header className="w-full max-w-[1200px] mx-auto px-page-margin pt-gutter-lg pb-gutter-sm flex items-center justify-center">
        <div className="inline-flex items-center gap-gutter-md">
          <div className="-rotate-12 shrink-0">
            <StickerSvg id="daisy" className="w-10 h-10" />
          </div>

          <div className="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5]">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              celebration
            </span>
            <h1 className="font-headline text-title-lg sm:text-headline-md">Foto Kamu Sudah Jadi!</h1>
          </div>

          <div className="rotate-12 shrink-0">
            <StickerSvg id="daisy" className="w-10 h-10" />
          </div>
        </div>
      </header>

      {/* Main Two-Column Layout */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-page-margin py-gutter-md pb-section">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Column (5 of 12 cols): Live Interactive Strip Preview */}
          <section aria-label="Pratinjau Strip Foto" className="lg:col-span-5 flex flex-col items-center gap-gutter-md">
            {frame.overlayUrl ? (
              <div
                ref={stripRef}
                onPointerMove={handlePointerMove}
                onPointerUp={() => setDraggingUid(null)}
                onPointerLeave={() => setDraggingUid(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropStickerOnPreview}
                className="relative w-72 border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] overflow-hidden bg-butter-white select-none touch-none"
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
                className={`relative border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-sm select-none touch-none overflow-hidden ${
                  layout === 'horizontal'
                    ? 'w-full max-w-[420px]'
                    : layout === 'grid-2x2' || layout === 'grid-2x3'
                      ? 'w-full max-w-[340px]'
                      : 'w-72'
                }`}
                style={getFramePatternCss(activeBgHex, customPattern)}
              >
                {renderStickersLayer()}

                <div
                  className="relative border-2 border-caramel-brown rounded-lg p-2 overflow-hidden"
                  style={{ backgroundColor: frame.innerBgHex }}
                >
                  <div
                    className={
                      layout === 'horizontal'
                        ? 'grid grid-cols-4 gap-1.5'
                        : layout === 'grid-2x2' || layout === 'grid-2x3'
                          ? 'grid grid-cols-2 gap-2'
                          : 'flex flex-col gap-2'
                    }
                  >
                    {effectivePhotos.map((src, idx) => (
                      <img
                        key={idx}
                        src={src}
                        alt={`Potret teman ${idx + 1}`}
                        draggable={false}
                        className={`w-full object-cover rounded-sm border-2 border-caramel-brown bg-butter-white ${
                          layout === 'horizontal' ? 'aspect-[3/4]' : 'aspect-[4/3]'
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
                <div className="flex items-center justify-between px-1 pt-1">
                  <span className="font-display text-title-sm truncate" style={{ color: activeTextHex }}>
                    {customFooterText.trim() || (showWatermark ? 'cheezu' : frame.footerLabel)}
                  </span>
                  <span className="font-label text-label-sm shrink-0" style={{ color: activeTextHex }}>
                    {showWatermark ? 'studio.cheezu.id' : frame.footerRight}
                  </span>
                </div>
              </div>
            )}

            <p className="font-body text-body-sm text-on-surface-variant text-center">
              {showWatermark
                ? 'Versi gratis: ber-watermark Cheezu (seret stiker untuk atur posisi)'
                : 'Versi bebas watermark — siap diunduh resolusi penuh!'}
            </p>
          </section>

          {/* Right Column (7 of 12 cols) */}
          <section aria-label="Edit Cepat dan Unduh" className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Quick Edit Card: Smartphone Filters, Pro Effects & Stiker */}
            <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-caramel-brown">
                  Filter HP, Efek Pro &amp; Stiker
                </h2>
                <span className="px-3 py-1 rounded-full bg-surface-container text-caramel-brown border-2 border-caramel-brown font-label text-label-sm">
                  Edit Cepat
                </span>
              </div>

              {/* 9 Smartphone Filters with Category Pills */}
              <div className="flex flex-col gap-gutter-sm">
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

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-gutter-sm">
                  {visibleFilters.map((item) => {
                    const active = filterId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        title={item.description}
                        onClick={() => setFilterId(item.id)}
                        className={
                          active
                            ? 'cursor-pointer bg-primary-container border-2 border-cheddar-yellow ring-2 ring-cheddar-yellow rounded-lg p-gutter-sm flex flex-col items-center gap-1.5'
                            : 'cursor-pointer bg-warm-cream border-2 border-caramel-brown rounded-lg p-gutter-sm flex flex-col items-center gap-1.5 hover:bg-surface-container'
                        }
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
              <div className="flex flex-col gap-gutter-sm">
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
              <div className="flex flex-col gap-gutter-sm">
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

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-gutter-sm">
                  {STICKER_DEFINITIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/x-cheezu-sticker',
                          JSON.stringify({ stickerId: st.id })
                        );
                      }}
                      title={`Tarik atau klik ${st.label}`}
                      onClick={() => addSticker({ stickerId: st.id })}
                      className="cursor-grab active:cursor-grabbing bg-warm-cream border-2 border-caramel-brown rounded-lg p-2 flex items-center justify-center hover:bg-primary-container active:scale-95 transition-transform duration-sticker-pop ease-sticker-pop aspect-square"
                    >
                      <StickerSvg id={st.id} className="w-8 h-8 pointer-events-none" />
                    </button>
                  ))}
                  {cmsStickers.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/x-cheezu-sticker',
                          JSON.stringify({ imageUrl: st.imageUrl })
                        );
                      }}
                      title={`Tarik atau klik ${st.name}`}
                      onClick={() => addSticker({ imageUrl: st.imageUrl })}
                      className="cursor-grab active:cursor-grabbing bg-warm-cream border-2 border-caramel-brown rounded-lg p-1.5 flex items-center justify-center hover:bg-primary-container active:scale-95 transition-transform duration-sticker-pop ease-sticker-pop aspect-square"
                    >
                      <img src={st.imageUrl} alt={st.name} className="w-8 h-8 object-contain" />
                    </button>
                  ))}
                </div>

                {/* Selected Sticker Transform Inspector (Resize + Rotate) */}
                {selectedSticker && (
                  <div className="bg-warm-cream border-2 border-caramel-brown rounded-lg p-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-caramel-brown">
                      Stiker Terpilih:
                    </span>
                    <label className="flex items-center gap-2 font-label text-label-sm">
                      <span>Ukuran</span>
                      <input
                        type="range"
                        min={0.5}
                        max={2.2}
                        step={0.1}
                        value={selectedSticker.scale ?? 1}
                        onChange={(e) =>
                          updateStickerTransform(selectedSticker.uid, {
                            scale: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center gap-2 font-label text-label-sm">
                      <span>Putar</span>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        step={5}
                        value={selectedSticker.rotationDeg}
                        onChange={(e) =>
                          updateStickerTransform(selectedSticker.uid, {
                            rotationDeg: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        removeSticker(selectedSticker.uid);
                        setSelectedStickerUid(null);
                      }}
                      className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container border border-caramel-brown font-label text-label-sm"
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons Stack */}
            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleDownload}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 transition-all duration-shutter-press ease-shutter-press"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  download
                </span>
                <span className="font-label text-label-lg">
                  {exporting === 'download' ? 'Memproses PNG...' : 'Unduh Foto'}
                </span>
              </button>

              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleShareStory}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 transition-all duration-shutter-press ease-shutter-press"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  share
                </span>
                <span className="font-label text-label-lg">
                  {exporting === 'story'
                    ? 'Menyiapkan 9:16...'
                    : 'Share ke Instagram Stories (9:16)'}
                </span>
              </button>

              <div className="flex flex-col sm:flex-row items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="w-full sm:flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] hover:bg-surface-container active:translate-y-[3px] active:shadow-[0_1px_0_#E6D8C5] transition-all duration-shutter-press ease-shutter-press"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    refresh
                  </span>
                  <span className="font-label text-label-lg">Buat Foto Baru</span>
                </button>

                {showWatermark && (
                  <button
                    type="button"
                    disabled={qrisLoading}
                    onClick={handleOpenWatermarkQris}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown hover:bg-cheddar-yellow transition-colors duration-shutter-press tabular-nums disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      auto_awesome
                    </span>
                    <span className="font-label text-label-md">
                      {qrisLoading ? 'Membuat QRIS...' : 'Hapus Watermark - Rp5.000 (QRIS)'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Promo Banner */}
            <Link
              href="/ldr"
              className="bg-cheddar-yellow text-on-primary border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_2px_0_#4A3B32] transition-all duration-shutter-press ease-shutter-press"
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
              <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </section>
        </div>
      </main>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-md"
        >
          {toast}
        </div>
      )}

      {/* QRIS Watermark Removal Modal */}
      {qrisTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qris-modal-title"
          className="fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col items-center text-center gap-gutter-md">
            <h2 id="qris-modal-title" className="font-headline text-headline-md text-caramel-brown">
              Hapus Watermark — Rp5.000
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Order ID: <span className="font-label text-caramel-brown">{qrisTx.orderId}</span>
            </p>
            <div className="w-36 h-36 rounded-xl bg-butter-white border-2 border-caramel-brown p-2 flex items-center justify-center">
              {qrisTx.qrisImageUrl ? (
                <img
                  src={qrisTx.qrisImageUrl}
                  alt="Kode QRIS Midtrans"
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrisGraphic />
              )}
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              {qrisTx.mode === 'midtrans'
                ? 'Scan QRIS untuk menghapus watermark Cheezu secara otomatis.'
                : 'Mode demo lokal aktif (konfirmasi untuk hapus watermark).'}
            </p>
            <div className="w-full flex gap-gutter-sm">
              <button
                type="button"
                onClick={() => setQrisTx(null)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={qrisLoading}
                onClick={handleConfirmWatermarkQris}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
              >
                {qrisLoading ? 'Memverifikasi...' : 'Konfirmasi Bayar (Demo)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
