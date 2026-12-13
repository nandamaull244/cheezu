'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  formatRupiah,
  FRAME_PATTERNS,
  getDefaultSlotsForLayout,
  getFramePatternCss,
  getReadableTextColor,
  LAYOUT_OPTIONS,
  type LayoutType,
  type PlacedSticker,
} from '@cheezu/image-engine';
import { QrisGraphic, STICKER_DEFINITIONS, StickerSvg } from '@cheezu/ui-kit';
import { ColorWheelPicker } from '@/components/ColorWheelPicker';
import { FramePreviewCard } from '@/components/FramePreviewCard';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import {
  confirmDemoQrisPayment,
  createBackendSession,
  createQrisCharge,
  DEFAULT_LANDING_CONFIG,
  fetchCmsStickers,
  fetchLandingConfig,
  type CmsStickerAsset,
  type LandingConfigData,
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

  const filteredFrames =
    selectedCategory === 'Semua'
      ? framesCatalog
      : framesCatalog.filter(
          (item) => item.category.toLowerCase() === selectedCategory.toLowerCase()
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
    const raw = e.dataTransfer.getData('application/x-cheezu-sticker');
    if (!raw || !previewStripRef.current) return;
    try {
      const parsed = JSON.parse(raw) as {
        stickerId?: PlacedSticker['stickerId'];
        imageUrl?: string;
      };
      const rect = previewStripRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      addSticker(parsed, { x, y });
    } catch {
      // Ignore malformed drop payload
    }
  };

  const renderSelectStickersLayer = () =>
    stickers.map((sticker) => {
      const scale = sticker.scale ?? 1;
      const isSelected = selectedStickerUid === sticker.uid;
      return (
        <div
          key={sticker.uid}
          role="button"
          tabIndex={0}
          aria-label="Seret untuk atur posisi stiker"
          onPointerDown={(e) => {
            e.stopPropagation();
            setDraggingUid(sticker.uid);
            setSelectedStickerUid(sticker.uid);
          }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing group z-20 rounded-md p-0.5 select-none ${
            isSelected ? 'ring-2 ring-cheddar-yellow bg-butter-white/30' : ''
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
              className="w-8 h-8 object-contain drop-shadow-sm"
            />
          ) : sticker.stickerId ? (
            <StickerSvg id={sticker.stickerId} className="w-8 h-8 drop-shadow-sm" />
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

      router.push('/booth');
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
      router.push('/booth');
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
              href="/"
              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] hover:bg-surface-container active:translate-y-[3px] active:shadow-[0_1px_0_#E6D8C5] transition-all duration-shutter-press ease-shutter-press"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span className="font-label text-label-lg hidden sm:inline">Kembali</span>
            </Link>
          </div>

          <div className="flex items-center justify-center text-center">
            <h1 className="font-headline text-title-lg sm:text-headline-md text-caramel-brown">
              Pilih Layout &amp; Frame
            </h1>
          </div>

          <div className="flex items-center justify-end">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown"
            >
              <span className="font-label text-label-sm sm:text-label-md">Langkah 1 dari 3</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Two-Column Split Layout */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-page-margin pt-gutter-lg pb-section">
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

            {/* Layout Cards (2 / 3 / 4 / 6 Foto Presets) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = layout === opt.id && !frame.overlayUrl;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setLayout(opt.id);
                      if (frame.overlayUrl) {
                        setFrameById('korea');
                      }
                    }}
                    className={
                      active
                        ? 'relative cursor-pointer bg-primary-container border-2 border-cheddar-yellow ring-2 ring-cheddar-yellow rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-sm flex flex-col items-center justify-between gap-gutter-xs text-center transition-all duration-shutter-press ease-shutter-press'
                        : 'cursor-pointer bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-sm flex flex-col items-center justify-between gap-gutter-xs text-center hover:bg-surface-container active:translate-y-[3px] active:shadow-[0_2px_0_#E6D8C5] transition-all duration-shutter-press ease-shutter-press'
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
                  className={`relative w-44 border-2 border-caramel-brown rounded-lg overflow-hidden shadow-[0_4px_0_#E6D8C5] bg-butter-white touch-none ${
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
                      : layout === 'grid-2x2' || layout === 'grid-2x3'
                        ? 'w-64'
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
                          layout === 'horizontal' ? 'aspect-[3/4]' : 'aspect-[4/3]'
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
                Tip: Seret stiker di atas pratinjau untuk langsung mengatur posisinya.
              </p>
            </div>
          </section>

          {/* Right Panel (7 of 12 cols) */}
          <section aria-labelledby="heading-pilih-frame" className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 id="heading-pilih-frame" className="font-headline text-headline-md text-caramel-brown">
                  Pilih Tema Frame
                </h2>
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
                <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-md">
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
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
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
                          onClick={() => addSticker({ stickerId: st.id })}
                          title={`Tarik atau klik ${st.label}`}
                          className="cursor-grab active:cursor-grabbing bg-warm-cream hover:bg-primary-container border-2 border-caramel-brown rounded-lg p-1.5 flex items-center justify-center aspect-square"
                        >
                          <StickerSvg id={st.id} className="w-7 h-7 pointer-events-none" />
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
                          onClick={() => addSticker({ imageUrl: st.imageUrl })}
                          title={`Tarik atau klik ${st.name}`}
                          className="cursor-grab active:cursor-grabbing bg-warm-cream hover:bg-primary-container border-2 border-caramel-brown rounded-lg p-1.5 flex items-center justify-center aspect-square"
                        >
                          <img
                            src={st.imageUrl}
                            alt={st.name}
                            draggable={false}
                            className="w-7 h-7 object-contain pointer-events-none"
                          />
                        </button>
                      ))}
                    </div>

                    {selectedSticker && (
                      <div className="bg-warm-cream border border-caramel-brown rounded-lg p-2.5 flex flex-wrap items-center gap-3 text-label-sm font-label">
                        <span>Stiker Aktif:</span>
                        <label className="flex items-center gap-1.5">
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
                        <label className="flex items-center gap-1.5">
                          <span>Putar</span>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            step={3}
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
                          className="px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container border border-caramel-brown"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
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
                      {isCampaignCat ? `✨ ${cat}` : cat}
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
                        ? 'relative cursor-pointer bg-primary-container border-2 border-cheddar-yellow ring-2 ring-cheddar-yellow rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col justify-between gap-gutter-sm text-left transition-all duration-shutter-press ease-shutter-press'
                        : 'cursor-pointer bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col justify-between gap-gutter-sm text-left hover:-translate-y-0.5 hover:bg-surface-container transition-all duration-shutter-press ease-shutter-press'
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
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop Checkout / Proceed Card */}
            <div className="hidden lg:flex justify-end pt-gutter-sm">
              <aside
                aria-label="Pembayaran Frame"
                className="w-full sm:w-[460px] bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex items-center gap-gutter-md"
              >
                {frame.isPremium && !isFrameUnlocked ? (
                  <div
                    className="shrink-0 w-24 h-24 rounded-md bg-butter-white border-2 border-caramel-brown p-1.5 flex items-center justify-center"
                    aria-label="Kode QRIS Midtrans"
                  >
                    <QrisGraphic />
                  </div>
                ) : (
                  <div className="shrink-0 w-20 h-20 rounded-xl bg-secondary-container border-2 border-caramel-brown flex items-center justify-center">
                    <span className="material-symbols-outlined text-[36px] text-on-secondary-container">
                      photo_camera
                    </span>
                  </div>
                )}

                <div className="flex-1 flex flex-col gap-2 min-w-0">
                  <div>
                    <h3 className="font-title text-title-sm text-caramel-brown leading-snug">
                      {frame.isPremium
                        ? isFrameUnlocked
                          ? `Frame Premium Aktif: ${frame.name}`
                          : `Frame Premium Dipilih: ${frame.name} - ${formatRupiah(frame.price)}`
                        : `Frame Dipilih: ${frame.name}`}
                    </h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {frame.isPremium && !isFrameUnlocked
                        ? 'Bayar instan via QRIS Midtrans'
                        : `Siap masuk studio kamera (${frame.slotCount ?? (layout === 'strip-1x3' ? 3 : 4)}x foto)!`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleProceed}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 transition-all duration-shutter-press ease-shutter-press"
                  >
                    <span className="font-label text-label-lg">
                      {submitting
                        ? 'Memproses...'
                        : frame.isPremium && !isFrameUnlocked
                          ? 'Bayar QRIS & Mulai Foto'
                          : 'Lanjut - Mulai Foto'}
                    </span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </div>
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
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60"
            >
              <span className="font-label text-label-lg">
                {submitting
                  ? 'Memproses...'
                  : frame.isPremium && !isFrameUnlocked
                    ? 'Bayar QRIS & Mulai Foto'
                    : 'Lanjut - Mulai Foto'}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* QRIS Payment Modal */}
      {pendingTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="select-qris-title"
          className="fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col items-center text-center gap-gutter-md">
            <h2 id="select-qris-title" className="font-headline text-headline-md text-caramel-brown">
              Bayar Frame {frame.name} — {formatRupiah(pendingTx.amount)}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Order ID: <span className="font-label text-caramel-brown">{pendingTx.orderId}</span>
            </p>
            <div className="w-40 h-40 rounded-xl bg-butter-white border-2 border-caramel-brown p-2 flex items-center justify-center">
              {pendingTx.qrisImageUrl ? (
                <img
                  src={pendingTx.qrisImageUrl}
                  alt="Kode QRIS Midtrans"
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrisGraphic />
              )}
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              {pendingTx.mode === 'midtrans'
                ? 'Scan QRIS dengan GoPay, OVO, DANA, atau mobile banking.'
                : 'Mode demo lokal aktif (konfirmasi instan untuk lanjut ke studio).'}
            </p>
            <div className="w-full flex gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPendingTx(null)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmQris}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
              >
                {submitting ? 'Memverifikasi...' : 'Konfirmasi & Mulai Foto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
