'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  formatRupiah,
  FRAME_PATTERNS,
  frameSupportsLayout,
  getDefaultSlotsForLayout,
  getFramePatternCss,
  getLayoutLabel,
  getReadableTextColor,
  LAYOUT_OPTIONS,
  type LayoutType,
} from '@cheezu/image-engine';
import { QrisGraphic } from '@cheezu/ui-kit';
import { ColorWheelPicker } from '@/components/ColorWheelPicker';
import { FramePreviewCard } from '@/components/FramePreviewCard';
import { QrisModal } from '@/components/QrisModal';
import {
  parseDroppedSticker,
  StickerInspector,
  StickerPaletteGrid,
  StickerStageLayer,
} from '@/components/StickerEditor';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import {
  confirmDemoPromoPayment,
  confirmDemoQrisPayment,
  createBackendSession,
  createPromoQrisCharge,
  createQrisCharge,
  DEFAULT_LANDING_CONFIG,
  fetchCmsStickers,
  fetchLandingConfig,
  type CmsStickerAsset,
  type LandingConfigData,
  type PromoQrisOrderResponse,
  type QrisTransactionResponse,
} from '@/lib/api';

const USER_COLOR_SWATCHES = [
  { label: 'Warm Cream', hex: '#FAF6F0' },
  { label: 'Peach Cafe', hex: '#FFEEDE' },
  { label: 'Soft Butter', hex: '#FFDDB8' },
  { label: 'Strawberry', hex: '#FFDAD8' },
  { label: 'Matcha Mint', hex: '#D3FBDA' },
  { label: 'Cheddar', hex: '#F59E0B' },
];

function LayoutWireframeIcon({ id, active }: { id: LayoutType; active: boolean }) {
  const cellClass = active
    ? 'bg-cheddar-yellow border border-caramel-brown'
    : 'bg-surface-container border border-caramel-brown';

  if (id === '1x1-landscape') {
    return (
      <div
        className="w-16 h-12 my-auto rounded-sm bg-butter-white border-2 border-caramel-brown p-1.5 flex"
        aria-hidden="true"
      >
        <span className={`flex-1 h-full rounded-sm ${cellClass}`} />
      </div>
    );
  }
  if (id === '1x1-portrait') {
    return (
      <div
        className="w-11 h-16 my-auto rounded-sm bg-butter-white border-2 border-caramel-brown p-1.5 flex"
        aria-hidden="true"
      >
        <span className={`flex-1 h-full rounded-sm ${cellClass}`} />
      </div>
    );
  }
  if (id === 'strip-1x2' || id === 'strip-1x3' || id === 'strip-1x4') {
    const count = id === 'strip-1x2' ? 2 : id === 'strip-1x3' ? 3 : 4;
    return (
      <div
        className="w-10 h-16 rounded-sm bg-butter-white border-2 border-caramel-brown p-1 flex flex-col gap-1"
        aria-hidden="true"
      >
        {Array.from({ length: count }).map((_, idx) => (
          <span key={idx} className={`flex-1 w-full rounded-sm ${cellClass}`} />
        ))}
      </div>
    );
  }
  if (id === 'horizontal') {
    return (
      <div
        className="w-16 h-12 my-auto rounded-sm bg-warm-cream border-2 border-caramel-brown p-1 flex items-center gap-1"
        aria-hidden="true"
      >
        <span className={`flex-1 h-full rounded-sm ${cellClass}`} />
        <span className={`flex-1 h-full rounded-sm ${cellClass}`} />
        <span className={`flex-1 h-full rounded-sm ${cellClass}`} />
        <span className={`flex-1 h-full rounded-sm ${cellClass}`} />
      </div>
    );
  }
  if (id === 'grid-2x3') {
    return (
      <div
        className="w-14 h-16 my-auto rounded-sm bg-warm-cream border-2 border-caramel-brown p-1 grid grid-cols-2 gap-1"
        aria-hidden="true"
      >
        {Array.from({ length: 6 }).map((_, idx) => (
          <span key={idx} className={`rounded-sm ${cellClass}`} />
        ))}
      </div>
    );
  }
  return (
    <div
      className="w-14 h-14 my-auto rounded-sm bg-warm-cream border-2 border-caramel-brown p-1 grid grid-cols-2 gap-1"
      aria-hidden="true"
    >
      <span className={`rounded-sm ${cellClass}`} />
      <span className={`rounded-sm ${cellClass}`} />
      <span className={`rounded-sm ${cellClass}`} />
      <span className={`rounded-sm ${cellClass}`} />
    </div>
  );
}

export default function SelectLayoutFramePage() {
  const router = useRouter();
  const {
    setSessionId,
    framesCatalog,
    layout,
    setLayout,
    frame,
    setFrameById,
    customBgHex,
    setCustomBgHex,
    customPattern,
    setCustomPattern,
    customFooterText,
    setCustomFooterText,
    stickers,
    addSticker,
    updateStickerPosition,
    updateStickerTransform,
    removeSticker,
    clearStickers,
    paidFrames,
    markFramePaid,
    markFramesPaid,
  } = useStudio();

  const previewStripRef = useRef<HTMLDivElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [landingConfig, setLandingConfig] = useState<LandingConfigData>(DEFAULT_LANDING_CONFIG);
  const [cmsStickers, setCmsStickers] = useState<CmsStickerAsset[]>([]);
  const [customPanelOpen, setCustomPanelOpen] = useState(false);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [selectedStickerUid, setSelectedStickerUid] = useState<string | null>(null);
  const [stickerDropHover, setStickerDropHover] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingTx, setPendingTx] = useState<QrisTransactionResponse | null>(null);
  const [pendingPromoOrder, setPendingPromoOrder] = useState<PromoQrisOrderResponse | null>(null);
  const [ldrRoomCode, setLdrRoomCode] = useState<string | null>(null);

  useEffect(() => {
    void fetchLandingConfig().then((cfg) => {
      setLandingConfig(cfg);
    });
    void fetchCmsStickers().then(setCmsStickers);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const campaignParam = params.get('campaign');
      if (campaignParam) {
        setSelectedCategory(campaignParam);
      }
      const ldrParam = params.get('ldr')?.trim().toUpperCase();
      if (ldrParam) {
        setLdrRoomCode(ldrParam);
      }
    }
  }, []);

  const categories = useMemo(() => {
    const base = ['Semua', 'Korea', 'Retro', 'Minimalis', 'Birthday', 'Event', 'Wedding'];
    const campaignFirst =
      landingConfig.campaignEnabled && landingConfig.campaignTag
        ? [landingConfig.campaignTag]
        : [];
    const dynamic = framesCatalog
      .map((item) => item.category)
      .filter((cat) => !base.includes(cat) && !campaignFirst.includes(cat));
    return ['Semua', ...campaignFirst, ...base.filter((c) => c !== 'Semua' && !campaignFirst.includes(c)), ...Array.from(new Set(dynamic))];
  }, [framesCatalog, landingConfig.campaignEnabled, landingConfig.campaignTag]);

  const filteredFrames = useMemo(
    () =>
      framesCatalog.filter((item) => {
        const layoutMatch = frameSupportsLayout(item, layout);
        const catMatch =
          selectedCategory === 'Semua' ||
          item.category.toLowerCase() === selectedCategory.toLowerCase();
        return layoutMatch && catMatch;
      }),
    [framesCatalog, layout, selectedCategory]
  );

  const isFrameUnlocked = !frame.isPremium || Boolean(paidFrames[frame.id]);
  const activeBgHex = customBgHex ?? frame.frameBgHex;
  const activeTextHex = customBgHex ? getReadableTextColor(activeBgHex) : frame.textColorHex;
  const activeLayoutOption = LAYOUT_OPTIONS.find((item) => item.id === layout);
  const proceduralSlotCount = activeLayoutOption?.slotCount ?? 4;
  const selectedSticker = stickers.find((s) => s.uid === selectedStickerUid) ?? null;

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingUid || !previewStripRef.current) return;
    const rect = previewStripRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    updateStickerPosition(draggingUid, x, y);
  };

  const handleDropStickerOnPreview = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setStickerDropHover(false);
    const dropped = parseDroppedSticker(e, previewStripRef.current);
    if (dropped) {
      addSticker(dropped.payload, { x: dropped.x, y: dropped.y });
    }
  };

  const renderSelectStickersLayer = () => (
    <StickerStageLayer
      stickers={stickers}
      selectedUid={selectedStickerUid}
      onSelect={setSelectedStickerUid}
      onStartDrag={setDraggingUid}
      onRemove={removeSticker}
    />
  );

  const handleProceed = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const session = await createBackendSession(layout, frame.id);
      setSessionId(session.id);

      if (frame.isPremium && !isFrameUnlocked) {
        const tx = await createQrisCharge({
          sessionId: session.id,
          purpose: 'FRAME_PREMIUM',
          frameId: frame.id,
        });
        setPendingTx(tx);
        return;
      }

      router.push(
        ldrRoomCode ? `/ldr/${encodeURIComponent(ldrRoomCode)}?styled=1` : '/booth'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmQris = async () => {
    if (!pendingTx || submitting) return;
    setSubmitting(true);
    try {
      await confirmDemoQrisPayment(pendingTx.orderId);
      markFramePaid(frame.id);
      setPendingTx(null);
      router.push(
        ldrRoomCode ? `/ldr/${encodeURIComponent(ldrRoomCode)}?styled=1` : '/booth'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const promoFrameIds = landingConfig.promoFrameIds ?? [];
  const promoFrames = framesCatalog.filter((f) => promoFrameIds.includes(f.id));
  const promoAllUnlocked =
    promoFrames.length > 0 && promoFrames.every((f) => !f.isPremium || Boolean(paidFrames[f.id]));

  const handleStartPromoBundle = async () => {
    if (submitting || promoFrames.length === 0) return;
    setSubmitting(true);
    try {
      const order = await createPromoQrisCharge();
      const targetIds = order.frameIds.length > 0 ? order.frameIds : promoFrameIds;
      if (order.free || order.paymentStatus === 'SETTLEMENT') {
        markFramesPaid(targetIds);
        return;
      }
      setPendingPromoOrder(order);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPromoBundle = async () => {
    if (!pendingPromoOrder || submitting) return;
    setSubmitting(true);
    try {
      const res = await confirmDemoPromoPayment(pendingPromoOrder.orderId);
      markFramesPaid(res.frameIds.length > 0 ? res.frameIds : promoFrameIds);
      setPendingPromoOrder(null);
    } finally {
      setSubmitting(false);
    }
  };

  const layoutTitle =
    LAYOUT_OPTIONS.find((item) => item.id === layout)?.label ?? 'Strip 1x4';

  const previewSlots =
    frame.slots && frame.slots.length > 0
      ? frame.slots
      : getDefaultSlotsForLayout(layout);

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown pb-36 lg:pb-0">
      {/* Header Bar */}
      <header className="w-full bg-warm-cream border-b-2 border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-page-margin py-gutter-md grid grid-cols-3 items-center gap-gutter-md">
          <div className="flex items-center justify-start">
            <Link
              href={ldrRoomCode ? `/ldr/${encodeURIComponent(ldrRoomCode)}` : '/'}
              className="cheezu-press min-h-[42px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] hover:bg-surface-container active:shadow-[0_1px_0_#E6D8C5]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span className="font-label text-label-lg hidden sm:inline">Kembali</span>
            </Link>
          </div>

          <div className="flex items-center justify-center text-center">
            <h1 className="font-headline text-title-lg sm:text-headline-md text-caramel-brown">
              {ldrRoomCode ? `Frame LDR (${ldrRoomCode})` : 'Pilih Layout & Frame'}
            </h1>
          </div>

          <div className="flex items-center justify-end">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown"
            >
              <span className="font-label text-label-sm sm:text-label-md">
                {ldrRoomCode ? 'Mode LDR · Langkah 1/3' : 'Langkah 1 dari 3'}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Two-Column Split Layout */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-page-margin pt-gutter-lg pb-36 lg:pb-section">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Panel (5 of 12 cols) */}
          <section aria-labelledby="heading-tata-letak" className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 id="heading-tata-letak" className="font-headline text-headline-md text-caramel-brown">
                Pilih Tata Letak
              </h2>
              <span className="font-label text-label-sm text-on-surface-variant">
                {LAYOUT_OPTIONS.length} format tersedia
              </span>
            </div>

            {/* Layout Cards (1 / 2 / 3 / 4 / 6 Foto Presets) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLayout(opt.id)}
                    className={
                      active
                        ? 'cheezu-press relative cursor-pointer bg-primary-container border-2 border-cheddar-yellow ring-2 ring-cheddar-yellow rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-sm flex flex-col items-center justify-between gap-gutter-xs text-center'
                        : 'cheezu-press cheezu-card-hover cursor-pointer bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-sm flex flex-col items-center justify-between gap-gutter-xs text-center hover:bg-surface-container'
                    }
                  >
                    {active && (
                      <span
                        className="w-5 h-5 rounded-full bg-cheddar-yellow border-2 border-caramel-brown flex items-center justify-center absolute -top-2 -right-2"
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined text-[13px] text-on-primary">check</span>
                      </span>
                    )}
                    <LayoutWireframeIcon id={opt.id} active={active} />
                    <span
                      className={`font-title text-label-md ${
                        active ? 'text-on-primary-container' : 'text-caramel-brown'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Miniature Preview */}
            <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col items-center gap-gutter-md">
              <div className="w-full flex items-center justify-between gap-2">
                <span className="font-title text-title-md text-caramel-brown">
                  Pratinjau {frame.overlayUrl ? frame.name : layoutTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border-2 border-caramel-brown font-label text-label-sm ${
                    frame.isPremium
                      ? 'bg-cheddar-yellow text-on-primary'
                      : 'bg-matcha-green text-on-secondary'
                  }`}
                >
                  {frame.badgeText}
                </span>
              </div>

              {frame.overlayUrl ? (
                <div
                  ref={previewStripRef}
                  onPointerMove={handlePreviewPointerMove}
                  onPointerUp={() => setDraggingUid(null)}
                  onPointerLeave={() => setDraggingUid(null)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setStickerDropHover(true);
                  }}
                  onDragLeave={() => setStickerDropHover(false)}
                  onDrop={handleDropStickerOnPreview}
                  className={`relative ${
                    (frame.canvasWidth ?? 600) / Math.max(1, frame.canvasHeight ?? 1800) >= 0.9
                      ? 'w-full max-w-[320px]'
                      : (frame.canvasWidth ?? 600) / Math.max(1, frame.canvasHeight ?? 1800) >= 0.58
                        ? 'w-60'
                        : 'w-44'
                  } border-2 border-caramel-brown rounded-lg overflow-hidden shadow-[0_4px_0_#E6D8C5] bg-butter-white touch-none ${
                    stickerDropHover ? 'ring-4 ring-cheddar-yellow' : ''
                  }`}
                  style={{
                    aspectRatio: `${frame.canvasWidth ?? 600} / ${frame.canvasHeight ?? 1800}`,
                  }}
                >
                  {previewSlots.map((slot, idx) => (
                    <img
                      key={idx}
                      src={DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length]}
                      alt={`Slot ${idx + 1}`}
                      draggable={false}
                      className="absolute object-cover"
                      style={{
                        left: `${slot.x * 100}%`,
                        top: `${slot.y * 100}%`,
                        width: `${slot.width * 100}%`,
                        height: `${slot.height * 100}%`,
                        transform: `rotate(${slot.rotationDeg ?? 0}deg)`,
                      }}
                    />
                  ))}
                  <img
                    src={frame.overlayUrl}
                    alt={frame.name}
                    draggable={false}
                    className="relative z-10 w-full h-full object-contain pointer-events-none"
                  />
                  {renderSelectStickersLayer()}
                </div>
              ) : (
                <div
                  ref={previewStripRef}
                  onPointerMove={handlePreviewPointerMove}
                  onPointerUp={() => setDraggingUid(null)}
                  onPointerLeave={() => setDraggingUid(null)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setStickerDropHover(true);
                  }}
                  onDragLeave={() => setStickerDropHover(false)}
                  onDrop={handleDropStickerOnPreview}
                  className={`relative border-2 border-caramel-brown rounded-lg p-gutter-sm shadow-[0_4px_0_#E6D8C5] transition-colors touch-none ${
                    layout === 'horizontal'
                      ? 'w-full max-w-[340px]'
                      : layout === '1x1-landscape' || layout === 'grid-2x2' || layout === 'grid-2x3'
                        ? 'w-64'
                        : layout === '1x1-portrait'
                          ? 'w-52'
                          : 'w-44'
                  } ${stickerDropHover ? 'ring-4 ring-cheddar-yellow' : ''}`}
                  style={getFramePatternCss(activeBgHex, customPattern)}
                >
                  {renderSelectStickersLayer()}
                  <div
                    className={
                      layout === 'horizontal'
                        ? 'grid grid-cols-4 gap-1.5'
                        : layout === 'grid-2x2' || layout === 'grid-2x3'
                          ? 'grid grid-cols-2 gap-2'
                          : 'flex flex-col gap-2'
                    }
                  >
                    {Array.from({ length: proceduralSlotCount }).map((_, idx) => (
                      <img
                        key={idx}
                        src={DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length]}
                        alt={`Slot foto ${idx + 1}`}
                        draggable={false}
                        className={`w-full object-cover rounded-sm border-2 border-caramel-brown bg-butter-white ${
                          layout === 'horizontal' || layout === '1x1-portrait'
                            ? 'aspect-[3/4]'
                            : 'aspect-[4/3]'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1.5 px-0.5">
                    <span className="font-display text-label-sm truncate" style={{ color: activeTextHex }}>
                      {customFooterText.trim() || frame.footerLabel}
                    </span>
                    <span className="font-label text-label-sm shrink-0" style={{ color: activeTextHex }}>
                      {frame.footerRight}
                    </span>
                  </div>
                </div>
              )}
              <p className="font-body text-[12px] text-on-surface-variant text-center">
                Tip: Seret atau ketuk stiker pada pratinjau untuk mengatur posisinya.
              </p>
            </div>
          </section>

          {/* Right Panel (7 of 12 cols) */}
          <section aria-labelledby="heading-pilih-frame" className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 id="heading-pilih-frame" className="font-headline text-headline-md text-caramel-brown">
                    Pilih Tema Frame
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Menampilkan {filteredFrames.length} tema yang cocok untuk{' '}
                    <strong>{layoutTitle}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomPanelOpen((v) => !v)}
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border-2 border-caramel-brown font-label text-label-sm transition-colors ${
                    customPanelOpen
                      ? 'bg-strawberry-pink text-on-tertiary'
                      : 'bg-butter-white text-caramel-brown hover:bg-primary-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">tune</span>
                  <span>{customPanelOpen ? 'Tutup Custom' : 'Custom Bingkai, Warna & Stiker'}</span>
                </button>
              </div>

              {/* User Custom Frame Preset Panel (Color Wheel + Pattern/Texture + Footer Text + Stickers) */}
              {customPanelOpen && (
                <div className="cheezu-drawer-up bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-sm text-caramel-brown">
                        1. Warna Bingkai (Color Wheel &amp; Preset)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomBgHex(null);
                          setCustomPattern('solid');
                        }}
                        className="px-2.5 py-1 rounded-full bg-warm-cream border border-caramel-brown font-label text-label-sm hover:bg-primary-container"
                      >
                        Reset Warna
                      </button>
                    </div>

                    <ColorWheelPicker
                      value={activeBgHex}
                      onChange={(hex) => {
                        if (frame.overlayUrl) setFrameById('korea');
                        setCustomBgHex(hex);
                      }}
                    />

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="font-label text-label-sm text-on-surface-variant">Cepat:</span>
                      {USER_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          onClick={() => {
                            if (frame.overlayUrl) setFrameById('korea');
                            setCustomBgHex(sw.hex);
                          }}
                          className={`w-7 h-7 rounded-full border-2 border-caramel-brown ${
                            activeBgHex.toUpperCase() === sw.hex.toUpperCase()
                              ? 'ring-2 ring-cheddar-yellow scale-110'
                              : ''
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                    <span className="font-title text-title-sm text-caramel-brown">
                      2. Pattern / Texture Bingkai
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {FRAME_PATTERNS.map((pat) => {
                        const active = customPattern === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            title={pat.description}
                            onClick={() => {
                              if (frame.overlayUrl) setFrameById('korea');
                              setCustomPattern(pat.id);
                            }}
                            className={`p-2 rounded-lg border-2 flex flex-col items-center gap-1 transition-colors ${
                              active
                                ? 'bg-primary-container border-cheddar-yellow ring-1 ring-cheddar-yellow'
                                : 'bg-warm-cream border-caramel-brown hover:bg-surface-container'
                            }`}
                          >
                            <span
                              className="w-8 h-6 rounded border border-caramel-brown"
                              style={getFramePatternCss(activeBgHex, pat.id)}
                            />
                            <span className="font-label text-[11px]">{pat.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant">
                    <span className="font-title text-title-sm text-caramel-brown">
                      3. Teks Bawah Bingkai
                    </span>
                    <input
                      type="text"
                      value={customFooterText}
                      onChange={(e) => setCustomFooterText(e.target.value)}
                      placeholder="Ketik teks footer sendiri (mis: Nanda & Bestie · 2026)"
                      maxLength={36}
                      className="px-3.5 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-sm text-caramel-brown">
                        4. Stiker Tambahan ({stickers.length} terpasang)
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
                          Hapus Semua
                        </button>
                      )}
                    </div>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      Klik untuk langsung tempel, atau tarik &amp; lepas ke bingkai pratinjau di kiri.
                    </p>
                    <StickerPaletteGrid cmsStickers={cmsStickers} onPickSticker={addSticker} />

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
              )}

              {/* Active Promo Bundle Bar when enabled with unlockable frames */}
              {landingConfig.promoEnabled && promoFrames.length > 0 && !promoAllUnlocked && (
                <div className="rounded-xl border-2 border-caramel-brown bg-primary-container px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-strawberry-pink text-on-tertiary border border-caramel-brown font-label text-[10px]">
                        {landingConfig.promoBadge}
                      </span>
                      <span className="font-title text-label-md sm:text-title-sm text-caramel-brown truncate">
                        {landingConfig.promoTitle}
                      </span>
                    </div>
                    <span className="font-body text-[11px] sm:text-body-sm text-on-surface-variant">
                      Unlock sekaligus: {promoFrames.map((f) => f.name).join(', ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleStartPromoBundle()}
                    className="cheezu-press px-3.5 py-1.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-sm tabular-nums"
                  >
                    {(landingConfig.promoPrice ?? 0) > 0
                      ? `Buka Semua (${formatRupiah(landingConfig.promoPrice ?? 0)})`
                      : 'Klaim Gratis Semua'}
                  </button>
                </div>
              )}

              {/* Active Seasonal Campaign Notice (when enabled in CMS) */}
              {landingConfig.campaignEnabled && (
                <div
                  className="rounded-xl border-2 border-caramel-brown px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: landingConfig.campaignAccentHex || '#84A98C' }}
                >
                  <div className="flex items-center gap-2 text-butter-white">
                    <span className="px-2.5 py-0.5 rounded-full bg-butter-white text-caramel-brown border border-caramel-brown font-label text-label-sm">
                      {landingConfig.campaignBadge}
                    </span>
                    <span className="font-title text-title-sm">{landingConfig.campaignName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(landingConfig.campaignTag)}
                    className="px-3 py-1 rounded-full bg-cheddar-yellow text-on-primary border border-caramel-brown font-label text-label-sm"
                  >
                    Lihat Frame {landingConfig.campaignTag}
                  </button>
                </div>
              )}

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-gutter-sm" role="tablist" aria-label="Kategori frame">
                {categories.map((cat) => {
                  const selected = selectedCategory === cat;
                  const isCampaignCat =
                    landingConfig.campaignEnabled &&
                    cat.toLowerCase() === landingConfig.campaignTag.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedCategory(cat)}
                      className={
                        selected
                          ? 'px-4 py-1.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-md transition-colors'
                          : isCampaignCat
                            ? 'px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-md transition-colors'
                            : 'px-4 py-1.5 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container font-label text-label-md transition-colors'
                      }
                    >
                      {isCampaignCat ? `Edisi ${cat}` : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grid of Frame Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-gutter-md items-stretch">
              {filteredFrames.map((item) => {
                const active = frame.id === item.id;
                const unlocked = !item.isPremium || Boolean(paidFrames[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFrameById(item.id);
                      setCustomBgHex(null);
                    }}
                    className={
                      active
                        ? 'cheezu-press relative cursor-pointer bg-primary-container border-2 border-cheddar-yellow ring-2 ring-cheddar-yellow rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col justify-between gap-gutter-sm text-left'
                        : 'cheezu-press cheezu-card-hover cursor-pointer bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col justify-between gap-gutter-sm text-left hover:bg-surface-container'
                    }
                  >
                    {active && (
                      <span
                        className="w-6 h-6 rounded-full bg-cheddar-yellow border-2 border-caramel-brown flex items-center justify-center absolute -top-2.5 -right-2.5 z-10"
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined text-[15px] text-on-primary">check</span>
                      </span>
                    )}

                    <div
                      className="w-full rounded-md border-2 border-caramel-brown overflow-hidden p-2 flex items-center justify-center bg-warm-cream"
                    >
                      <FramePreviewCard frame={item} compact />
                    </div>

                    <div className="flex flex-col gap-1.5 w-full">
                      <h3
                        className={`font-title text-title-md ${
                          active ? 'text-on-primary-container' : 'text-caramel-brown'
                        }`}
                      >
                        {item.name}
                      </h3>
                      <span className="font-label text-[11px] text-on-surface-variant">
                        {item.overlayUrl ? getLayoutLabel(item.layoutType) : 'Semua Tata Letak'} ·{' '}
                        {item.category}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`self-start px-3 py-0.5 rounded-full border-2 border-caramel-brown font-label text-label-sm tabular-nums ${
                            item.isPremium
                              ? 'bg-cheddar-yellow text-on-primary'
                              : 'bg-matcha-green text-on-secondary'
                          }`}
                        >
                          {item.badgeText || formatRupiah(item.price)}
                        </span>
                        {item.isPremium && unlocked && (
                          <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container border border-caramel-brown font-label text-label-sm">
                            Lunas
                          </span>
                        )}
                        {landingConfig.promoEnabled &&
                          promoFrameIds.includes(item.id) &&
                          !unlocked && (
                            <span className="px-2 py-0.5 rounded-full bg-strawberry-pink/30 text-caramel-brown border border-caramel-brown font-label text-[10px]">
                              Paket Promo
                            </span>
                          )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredFrames.length === 0 && (
              <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg text-center flex flex-col items-center gap-gutter-sm">
                <p className="font-title text-title-md text-caramel-brown">
                  Belum ada bingkai {selectedCategory !== 'Semua' ? `kategori ${selectedCategory} ` : ''}untuk {layoutTitle}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Pilih kategori lain atau lihat seluruh koleksi bingkai yang tersedia.
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Semua')}
                  className="px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-sm"
                >
                  Lihat Semua Bingkai
                </button>
              </div>
            )}

            {/* Desktop Checkout / Proceed Card — full width aligned with right column */}
            <div className="hidden lg:block pt-gutter-sm">
              <aside
                aria-label="Pembayaran Frame"
                className="w-full bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0 flex-1">
                  {frame.isPremium && !isFrameUnlocked ? (
                    <div
                      className="shrink-0 w-20 h-20 rounded-md bg-butter-white border-2 border-caramel-brown p-1.5 flex items-center justify-center"
                      aria-label="Kode QRIS Midtrans"
                    >
                      <QrisGraphic />
                    </div>
                  ) : (
                    <div className="shrink-0 w-16 h-16 rounded-xl bg-secondary-container border-2 border-caramel-brown flex items-center justify-center">
                      <span className="material-symbols-outlined text-[30px] text-on-secondary-container">
                        photo_camera
                      </span>
                    </div>
                  )}

                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-caramel-brown leading-snug truncate">
                      {frame.isPremium
                        ? isFrameUnlocked
                          ? `Frame Premium Aktif: ${frame.name}`
                          : `Frame Premium: ${frame.name} - ${formatRupiah(frame.price)}`
                        : `Frame Dipilih: ${frame.name}`}
                    </h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {frame.isPremium && !isFrameUnlocked
                        ? 'Bayar instan via QRIS Midtrans'
                        : `Siap masuk studio kamera (${
                            frame.overlayUrl ? (frame.slotCount ?? proceduralSlotCount) : proceduralSlotCount
                          }x foto)!`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleProceed}
                  className="cheezu-press shrink-0 min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60"
                >
                  <span className="font-label text-label-lg whitespace-nowrap">
                    {submitting
                      ? 'Memproses...'
                      : frame.isPremium && !isFrameUnlocked
                        ? ldrRoomCode
                          ? 'Bayar QRIS & Masuk Room LDR'
                          : 'Bayar QRIS & Mulai Foto'
                        : ldrRoomCode
                          ? 'Lanjut ke Room LDR'
                          : 'Lanjut - Mulai Foto'}
                  </span>
                </button>
              </aside>
            </div>
          </section>
        </div>
      </main>

      {/* Mobile Bottom Sheet Checkout */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-butter-white border-t-2 border-caramel-brown rounded-t-xl shadow-[0_-6px_0_#E6D8C5] p-gutter-md">
        <div className="max-w-md mx-auto flex items-center gap-gutter-md">
          {frame.isPremium && !isFrameUnlocked && (
            <div className="shrink-0 w-16 h-16 rounded-md bg-butter-white border-2 border-caramel-brown p-1">
              <QrisGraphic />
            </div>
          )}
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-title text-title-sm text-caramel-brown truncate">
                {frame.name} · {formatRupiah(frame.price)}
              </span>
              <span className="font-label text-label-sm text-on-surface-variant shrink-0">
                {frame.overlayUrl ? `${frame.slotCount ?? 4} Foto` : layoutTitle}
              </span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleProceed}
              className="cheezu-press w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60"
            >
              <span className="font-label text-label-lg">
                {submitting
                  ? 'Memproses...'
                  : frame.isPremium && !isFrameUnlocked
                    ? ldrRoomCode
                      ? 'Bayar QRIS & Masuk Room LDR'
                      : 'Bayar QRIS & Mulai Foto'
                    : ldrRoomCode
                      ? 'Lanjut ke Room LDR'
                      : 'Lanjut - Mulai Foto'}
              </span>
            </button>
          </div>
        </div>
      </div>

      <QrisModal
        tx={pendingTx}
        title={pendingTx ? `Bayar Frame ${frame.name}: ${formatRupiah(pendingTx.amount)}` : ''}
        titleId="select-qris-title"
        midtransHint="Scan QRIS dengan GoPay, OVO, DANA, atau mobile banking."
        demoHint="Mode demo lokal aktif (konfirmasi instan untuk lanjut ke studio)."
        loading={submitting}
        confirmLabel="Konfirmasi & Mulai Foto"
        onClose={() => setPendingTx(null)}
        onConfirm={handleConfirmQris}
      />

      <QrisModal
        tx={
          pendingPromoOrder
            ? {
                id: pendingPromoOrder.orderId,
                sessionId: 'promo-bundle',
                orderId: pendingPromoOrder.orderId,
                amount: pendingPromoOrder.amount,
                purpose: 'FRAME_PREMIUM',
                paymentStatus: pendingPromoOrder.paymentStatus,
                qrisPayload: pendingPromoOrder.qrisPayload,
                qrisImageUrl: pendingPromoOrder.qrisImageUrl,
                mode: pendingPromoOrder.mode,
              }
            : null
        }
        title={
          pendingPromoOrder
            ? `Buka ${promoFrames.length} Frame Promo: ${formatRupiah(pendingPromoOrder.amount)}`
            : ''
        }
        titleId="select-promo-qris-title"
        midtransHint="Scan QRIS untuk membuka semua frame yang termasuk dalam promo ini."
        demoHint="Mode demo lokal aktif (konfirmasi instan untuk unlock semua frame promo)."
        loading={submitting}
        confirmLabel="Konfirmasi & Buka Semua Frame"
        onClose={() => setPendingPromoOrder(null)}
        onConfirm={() => void handleConfirmPromoBundle()}
      />
    </div>
  );
}
