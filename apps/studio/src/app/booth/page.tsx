'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  COLOR_FILTERS,
  getDefaultSlotsForLayout,
  getFramePatternCss,
  getLayoutLabel,
  getReadableTextColor,
  STUDIO_LIGHTING_MODES,
} from '@cheezu/image-engine';
import { PhotoCropModal } from '@/components/PhotoCropModal';
import {
  parseDroppedSticker,
  StickerInspector,
  StickerPaletteGrid,
  StickerStageLayer,
} from '@/components/StickerEditor';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import { fetchCmsStickers, type CmsStickerAsset } from '@/lib/api';
import { playCountdownBeep, playShutterSound, unlockAudio } from '@/lib/sound';

export default function StudioBoothPage() {
  const router = useRouter();
  const {
    layout,
    frame,
    slots,
    setSlotPhoto,
    resetSlots,
    filterId,
    setFilterId,
    lightingId,
    setLightingId,
    lightingIntensity,
    setLightingIntensity,
    exposure,
    setExposure,
    proEffects,
    setProEffects,
    customBgHex,
    customPattern,
    stickers,
    addSticker,
    updateStickerPosition,
    updateStickerTransform,
    removeSticker,
  } = useStudio();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stripStageRef = useRef<HTMLDivElement | null>(null);
  const activeUploadInputRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const [cameraReady, setCameraReady] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraRestartNonce, setCameraRestartNonce] = useState(0);

  const [mirror, setMirror] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [zoom, setZoom] = useState<1 | 1.2 | 1.4>(1);
  const [timerSec, setTimerSec] = useState<0 | 3 | 5>(3);
  const [pauseSec] = useState<1 | 2>(1);
  const [autoCombo, setAutoCombo] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [rightTab, setRightTab] = useState<'slots' | 'frame-stickers'>('slots');
  const [activeToolDrawer, setActiveToolDrawer] = useState<'none' | 'lighting' | 'filters' | 'stickers'>('none');

  const [cmsStickers, setCmsStickers] = useState<CmsStickerAsset[]>([]);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [selectedStickerUid, setSelectedStickerUid] = useState<string | null>(null);
  const [stickerDropHover, setStickerDropHover] = useState(false);

  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isShooting, setIsShooting] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [deletedSlotUndo, setDeletedSlotUndo] = useState<{ index: number; photo: string } | null>(null);
  const [boothNotice, setBoothNotice] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<{ slotIndex: number; src: string } | null>(null);
  const shootCancelledRef = useRef(false);
  const countdownCancelRef = useRef<(() => void) | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showBoothNotice = useCallback((msg: string) => {
    setBoothNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setBoothNotice(null), 2400);
  }, []);

  const totalSlots = slots.length;
  const filledCount = slots.filter(Boolean).length;
  const remainingCount = totalSlots - filledCount;
  const activeFilter = COLOR_FILTERS.find((f) => f.id === filterId) ?? COLOR_FILTERS[0];
  const activeLighting =
    STUDIO_LIGHTING_MODES.find((m) => m.id === lightingId) ?? STUDIO_LIGHTING_MODES[0];
  const activeBgHex = customBgHex ?? frame.frameBgHex;
  const activeTextHex = customBgHex ? getReadableTextColor(activeBgHex) : frame.textColorHex;

  const canvaSlots =
    frame.slots && frame.slots.length > 0
      ? frame.slots
      : getDefaultSlotsForLayout(frame.layoutType ?? layout);

  const bindVideoRef = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current) {
      if (el.srcObject !== streamRef.current) {
        el.srcObject = streamRef.current;
      }
      void el.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    void fetchCmsStickers().then(setCmsStickers);
  }, []);

  useEffect(() => {
    const firstEmpty = slots.findIndex((item) => item === null);
    if (firstEmpty !== -1) {
      setActiveSlot(firstEmpty);
    }
  }, [slots]);

  useEffect(() => {
    let cancelled = false;
    setVideoPlaying(false);

    async function startCamera(attempt = 0) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          window.isSecureContext
            ? 'Browser belum mendukung akses kamera. Gunakan tombol Unggah Foto atau Mode Demo.'
            : 'Kamera hanya aktif lewat HTTPS. Buka dengan alamat https:// atau gunakan Unggah Foto.'
        );
        return;
      }

      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const videoTrack = stream.getVideoTracks()[0];
        if (!videoTrack || videoTrack.readyState !== 'live') {
          stream.getTracks().forEach((t) => t.stop());
          if (attempt < 3) {
            const id = window.setTimeout(() => void startCamera(attempt + 1), 450);
            timersRef.current.push(id);
          } else {
            setCameraReady(false);
            setCameraError('Kamera tidak terbaca. Klik "Reset Kamera" atau unggah foto.');
          }
          return;
        }

        videoTrack.addEventListener('ended', () => {
          if (!cancelled) {
            setCameraReady(false);
            setVideoPlaying(false);
            setCameraError('Koneksi kamera terputus. Klik "Reset Kamera".');
          }
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
        setCameraError(null);
      } catch (err) {
        if (cancelled) return;
        const errName = (err as Error)?.name || '';
        if ((errName === 'NotReadableError' || errName === 'AbortError') && attempt < 3) {
          const id = window.setTimeout(() => void startCamera(attempt + 1), 450);
          timersRef.current.push(id);
          return;
        }
        setCameraError('Izin kamera belum aktif atau dipakai tab lain. Bisa jepret Mode Demo atau Unggah Foto.');
        setCameraReady(false);
      }
    }

    const bootTimer = window.setTimeout(() => void startCamera(0), 120);
    timersRef.current.push(bootTimer);

    const timers = timersRef.current;
    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [cameraRestartNonce]);

  const combinedLiveFilter = [
    activeFilter.cssFilter !== 'none' ? activeFilter.cssFilter : '',
    exposure !== 100 ? `brightness(${(exposure / 100).toFixed(2)})` : '',
    proEffects.skinSmooth ? 'contrast(0.95) saturate(1.02)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const getSlotAspectRatio = useCallback(
    (slotIdx: number): number => {
      if (frame.overlayUrl) {
        const slotDef = canvaSlots[slotIdx];
        if (slotDef) {
          const cw = frame.canvasWidth ?? 600;
          const ch = frame.canvasHeight ?? 1800;
          return Math.max(0.3, Math.min(2.5, (slotDef.width * cw) / (slotDef.height * ch)));
        }
      }
      return layout === 'horizontal' || layout === '1x1-portrait' ? 3 / 4 : 4 / 3;
    },
    [canvaSlots, frame.canvasHeight, frame.canvasWidth, frame.overlayUrl, layout]
  );

  const captureFromVideoOrFallback = useCallback(
    async (slotIdx: number): Promise<string> => {
      setFlashActive(true);
      if (soundEnabled) playShutterSound();
      window.setTimeout(() => setFlashActive(false), 180);

      const video = videoRef.current;
      if (video && cameraReady && video.videoWidth > 0) {
        const targetRatio = getSlotAspectRatio(slotIdx);
        const w = targetRatio >= 1 ? 960 : Math.round(960 * targetRatio);
        const h = targetRatio >= 1 ? Math.round(960 / targetRatio) : 960;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          if (mirror) {
            ctx.translate(w, 0);
            ctx.scale(-1, 1);
          }
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          const videoRatio = vw / vh;
          let baseW = vw;
          let baseH = vh;
          if (videoRatio > targetRatio) {
            baseW = vh * targetRatio;
          } else {
            baseH = vw / targetRatio;
          }
          const cropW = baseW / zoom;
          const cropH = baseH / zoom;
          const sx = (vw - cropW) / 2;
          const sy = (vh - cropH) / 2;

          ctx.filter = exposure !== 100 ? `brightness(${(exposure / 100).toFixed(2)})` : 'none';
          ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, w, h);
          ctx.restore();
          return canvas.toDataURL('image/jpeg', 0.92);
        }
      }

      return DEFAULT_SAMPLE_PHOTOS[slotIdx % DEFAULT_SAMPLE_PHOTOS.length];
    },
    [cameraReady, exposure, getSlotAspectRatio, mirror, soundEnabled, zoom]
  );

  const clearSlotWithUndo = useCallback(
    (slotIndex: number) => {
      const existing = slots[slotIndex];
      if (!existing) return;
      setSlotPhoto(slotIndex, null);
      setActiveSlot(slotIndex);
      setDeletedSlotUndo({ index: slotIndex, photo: existing });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setDeletedSlotUndo(null), 5000);
    },
    [setSlotPhoto, slots]
  );

  const handleUndoSlotDelete = useCallback(() => {
    if (!deletedSlotUndo) return;
    setSlotPhoto(deletedSlotUndo.index, deletedSlotUndo.photo);
    setActiveSlot(deletedSlotUndo.index);
    setDeletedSlotUndo(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  }, [deletedSlotUndo, setSlotPhoto]);

  const handleCancelCapture = useCallback(() => {
    shootCancelledRef.current = true;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    countdownCancelRef.current?.();
    countdownCancelRef.current = null;
    setCountdown(null);
    setIsShooting(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isShooting) {
        handleCancelCapture();
      } else if (activeToolDrawer !== 'none') {
        setActiveToolDrawer('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeToolDrawer, handleCancelCapture, isShooting]);

  const runCountdown = (seconds: number) =>
    new Promise<boolean>((resolve) => {
      if (shootCancelledRef.current) {
        resolve(false);
        return;
      }
      if (seconds <= 0) {
        resolve(true);
        return;
      }
      let remaining = seconds;
      let finished = false;
      const done = (completed: boolean) => {
        if (finished) return;
        finished = true;
        countdownCancelRef.current = null;
        setCountdown(null);
        resolve(completed);
      };
      countdownCancelRef.current = () => done(false);
      setCountdown(remaining);
      if (soundEnabled) playCountdownBeep(remaining);
      const tick = () => {
        if (shootCancelledRef.current) {
          done(false);
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          done(true);
        } else {
          setCountdown(remaining);
          if (soundEnabled) playCountdownBeep(remaining);
          const id = window.setTimeout(tick, 1000);
          timersRef.current.push(id);
        }
      };
      const id = window.setTimeout(tick, 1000);
      timersRef.current.push(id);
    });

  const handleCapture = async (singleSlotOnly = false) => {
    if (isShooting) return;
    if (soundEnabled) unlockAudio();
    shootCancelledRef.current = false;
    setIsShooting(true);

    try {
      if (singleSlotOnly || !autoCombo) {
        const idx = Math.max(0, Math.min(totalSlots - 1, activeSlot));
        setActiveSlot(idx);
        const completed = await runCountdown(timerSec);
        if (!completed || shootCancelledRef.current) return;
        const dataUrl = await captureFromVideoOrFallback(idx);
        setSlotPhoto(idx, dataUrl);
      } else {
        const targets =
          filledCount === totalSlots
            ? Array.from({ length: totalSlots }, (_, i) => i)
            : Array.from({ length: totalSlots }, (_, i) => i).filter((i) => slots[i] === null);

        if (filledCount === totalSlots) resetSlots();

        for (let tIdx = 0; tIdx < targets.length; tIdx++) {
          if (shootCancelledRef.current) return;
          const slotIndex = targets[tIdx];
          setActiveSlot(slotIndex);
          const completed = await runCountdown(timerSec > 0 ? timerSec : 1);
          if (!completed || shootCancelledRef.current) return;
          const dataUrl = await captureFromVideoOrFallback(slotIndex);
          setSlotPhoto(slotIndex, dataUrl);

          if (tIdx < targets.length - 1) {
            await new Promise<void>((r) => {
              const prevCancel = countdownCancelRef.current;
              const id = window.setTimeout(() => {
                countdownCancelRef.current = prevCancel;
                r();
              }, pauseSec * 1000);
              timersRef.current.push(id);
              countdownCancelRef.current = () => {
                window.clearTimeout(id);
                r();
              };
            });
          }
        }
      }
    } finally {
      countdownCancelRef.current = null;
      setCountdown(null);
      setIsShooting(false);
    }
  };

  const handleFileUpload = (slotIndex: number, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropTarget({ slotIndex, src: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAndProceed = () => {
    slots.forEach((item, idx) => {
      if (!item) setSlotPhoto(idx, DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length]);
    });
    router.push('/result');
  };

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleStickerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingUid || !stripStageRef.current) return;
    const rect = stripStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    updateStickerPosition(
      draggingUid,
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height
    );
  };

  const handleDropStickerOnStage = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setStickerDropHover(false);
    const dropped = parseDroppedSticker(e, stripStageRef.current);
    if (dropped) {
      addSticker(dropped.payload, { x: dropped.x, y: dropped.y });
    }
  };

  const renderBoothStickersLayer = () => (
    <StickerStageLayer
      stickers={stickers}
      selectedUid={selectedStickerUid}
      onSelect={setSelectedStickerUid}
      onStartDrag={setDraggingUid}
      onRemove={removeSticker}
      zIndexClass="z-30"
    />
  );

  const activeLiveFilterStyle: React.CSSProperties = {
    filter: combinedLiveFilter || 'none',
    transform: `${mirror ? 'scaleX(-1)' : ''} scale(${zoom})`.trim(),
  };

  const ringPx = lightingIntensity === 'low' ? 8 : lightingIntensity === 'max' ? 20 : 14;
  const glowSpread = lightingIntensity === 'low' ? 24 : lightingIntensity === 'max' ? 68 : 42;
  const screenLightingStyle: React.CSSProperties =
    lightingId === 'off'
      ? {}
      : {
          boxShadow: `inset 0 0 0 ${ringPx}px ${activeLighting.ringColor}, inset 0 0 ${glowSpread}px ${Math.round(
            glowSpread / 3
          )}px ${activeLighting.glowColor}`,
        };

  const selectedSticker = stickers.find((s) => s.uid === selectedStickerUid) ?? null;
  const displayPhotoNum = Math.min(totalSlots, activeSlot + 1);

  return (
    <div
      className="min-h-screen lg:h-screen lg:overflow-hidden pb-24 lg:pb-0 flex flex-col bg-warm-cream text-caramel-brown transition-[box-shadow] duration-200"
      style={screenLightingStyle}
    >
      {/* Compact Studio Header */}
      <header className="w-full bg-warm-cream/95 border-b-2 border-outline-variant shrink-0">
        <div className="max-w-[1380px] mx-auto px-gutter-md lg:px-page-margin py-2 grid grid-cols-3 items-center gap-2">
          <div className="flex items-center justify-start">
            <Link
              href="/select"
              className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_3px_0_#E6D8C5] hover:bg-surface-container font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
              <span className="hidden sm:inline">Ganti Frame</span>
            </Link>
          </div>

          <div className="flex items-center justify-center gap-2">
            <span className="font-display text-title-lg sm:text-headline-md text-caramel-brown">
              cheezu
            </span>
            <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm whitespace-nowrap">
              {frame.name}
            </span>
          </div>

          <div className="flex items-center justify-end">
            <span
              role="status"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown font-label text-label-sm"
            >
              Langkah 2 dari 3
            </span>
          </div>
        </div>
      </header>

      {/* Main Split-Screen Studio Workspace (Desktop fits 1 screen without scrolling!) */}
      <main className="flex-1 min-h-0 max-w-[1380px] w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-sm lg:py-gutter-md flex flex-col gap-2">
        {cameraError && (
          <div className="shrink-0 bg-primary-container border-2 border-caramel-brown rounded-full px-4 py-1.5 flex flex-wrap items-center justify-center gap-2 text-center font-body text-body-sm text-on-primary-container">
            <span>{cameraError}</span>
            <button
              type="button"
              onClick={() => setCameraRestartNonce((n) => n + 1)}
              className="px-2.5 py-0.5 rounded-full bg-cheddar-yellow text-on-primary border border-caramel-brown font-label text-label-sm"
            >
              Reset Kamera
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-stretch">
          {/* ==================== LEFT COLUMN (7 cols): LARGE LIVE CAMERA STAGE ==================== */}
          <section
            aria-label="Kamera Studio Langsung"
            className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-sm lg:p-gutter-md flex flex-col gap-2 min-h-0"
          >
            {/* Camera Card Header + Compact Tools */}
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-title text-title-sm text-caramel-brown">Ambil Foto</span>
                <span className="px-2.5 py-0.5 rounded-full bg-warm-cream border border-caramel-brown font-label text-label-sm tabular-nums">
                  Slot {displayPhotoNum} / {totalSlots}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => (z === 1 ? 1.2 : z === 1.2 ? 1.4 : 1))}
                  className="px-2.5 py-1 rounded-full bg-warm-cream border border-caramel-brown font-label text-label-sm tabular-nums"
                >
                  {zoom}x
                </button>
                <button
                  type="button"
                  aria-pressed={mirror}
                  onClick={() => setMirror((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    mirror ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream text-caramel-brown'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">flip</span>
                  <span>Mirror</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showGrid}
                  onClick={() => setShowGrid((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    showGrid ? 'bg-primary-container text-on-primary-container' : 'bg-warm-cream'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">grid_on</span>
                  <span className="hidden sm:inline">Kisi</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveToolDrawer((d) => (d === 'filters' ? 'none' : 'filters'))
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    activeToolDrawer === 'filters' ? 'bg-primary-container' : 'bg-warm-cream'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">auto_fix_high</span>
                  <span>{activeFilter.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveToolDrawer((d) => (d === 'lighting' ? 'none' : 'lighting'))
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    lightingId !== 'off' || activeToolDrawer === 'lighting'
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-warm-cream'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">light_mode</span>
                  <span>{activeLighting.shortName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveToolDrawer((d) => (d === 'stickers' ? 'none' : 'stickers'));
                    setRightTab('frame-stickers');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    activeToolDrawer === 'stickers' ? 'bg-strawberry-pink text-on-tertiary' : 'bg-warm-cream'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">sentiment_satisfied</span>
                  <span>Stiker ({stickers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    if (next) unlockAudio();
                  }}
                  title={soundEnabled ? 'Matikan suara aba-aba' : 'Nyalakan suara aba-aba'}
                  aria-label={soundEnabled ? 'Matikan suara aba-aba' : 'Nyalakan suara aba-aba'}
                  className={`w-7 h-7 rounded-full border border-caramel-brown inline-flex items-center justify-center ${
                    soundEnabled ? 'bg-primary-container text-on-primary-container' : 'bg-warm-cream'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {soundEnabled ? 'volume_up' : 'volume_off'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCameraRestartNonce((n) => n + 1)}
                  title="Reset kamera"
                  aria-label="Reset kamera"
                  className="w-7 h-7 rounded-full bg-warm-cream border border-caramel-brown inline-flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title="Layar penuh"
                  aria-label="Layar penuh"
                  className="hidden sm:inline-flex w-7 h-7 rounded-full bg-warm-cream border border-caramel-brown items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">fullscreen</span>
                </button>
              </div>
            </div>

            {/* Live Webcam Viewfinder Container (Fixed mount -> Zero flicker between slots!) */}
            <div className="relative flex-1 min-h-[260px] lg:min-h-0 rounded-xl border-2 border-caramel-brown overflow-hidden bg-warm-cream flex items-center justify-center">
              {cameraReady ? (
                <>
                  <video
                    ref={bindVideoRef}
                    width={960}
                    height={720}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={(e) => {
                      void e.currentTarget.play().catch(() => {});
                      setVideoPlaying(true);
                    }}
                    onPlaying={() => setVideoPlaying(true)}
                    className="w-full h-full object-cover transition-transform duration-150"
                    style={activeLiveFilterStyle}
                  />
                  {!videoPlaying && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-warm-cream/90 text-caramel-brown font-label text-label-md">
                      <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                        videocam
                      </span>
                      <span>Menghubungkan kamera...</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="relative w-full h-full">
                  <img
                    src={DEFAULT_SAMPLE_PHOTOS[activeSlot % DEFAULT_SAMPLE_PHOTOS.length]}
                    alt={`Pratinjau demo slot ${activeSlot + 1}`}
                    className="w-full h-full object-cover"
                    style={activeLiveFilterStyle}
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-butter-white/90 border border-caramel-brown font-label text-label-sm">
                    Mode Demo (Kamera Nonaktif)
                  </span>
                </div>
              )}

              {lightingId !== 'off' && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundColor: activeLighting.tintOverlay }}
                />
              )}

              {showGrid && (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, cell) => (
                    <div key={cell} className="border border-butter-white/60" />
                  ))}
                </div>
              )}

              {flashActive && <div className="cheezu-shutter-flash pointer-events-none absolute inset-0 bg-butter-white" />}

              {countdown !== null && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-caramel-brown/25">
                  <div
                    key={countdown}
                    className="cheezu-countdown-digit w-20 h-20 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] flex items-center justify-center"
                  >
                    <span className="font-display text-display-md tabular-nums">{countdown}</span>
                  </div>
                  <span className="px-4 py-1 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown font-label text-label-md">
                    Siap-siap... Cheezu!
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelCapture}
                    className="cheezu-press px-4 py-1.5 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown font-label text-label-sm hover:bg-error-container"
                  >
                    Batalkan
                  </button>
                </div>
              )}

              {/* Floating Quick Drawers Inside Stage (Never pushes shutter off screen!) */}
              {activeToolDrawer === 'lighting' && (
                <div className="cheezu-drawer-up absolute inset-x-3 bottom-3 z-20 bg-butter-white border-2 border-caramel-brown rounded-xl p-3 shadow-[0_4px_0_#4A3B32] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm">Studio Lighting &amp; Soft Skin</span>
                    <button
                      type="button"
                      onClick={() => setActiveToolDrawer('none')}
                      className="font-label text-label-sm underline"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STUDIO_LIGHTING_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setLightingId(m.id)}
                        className={`px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                          lightingId === m.id ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setProEffects((p) => ({ ...p, skinSmooth: !p.skinSmooth }))}
                      className={`px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                        proEffects.skinSmooth ? 'bg-matcha-green text-on-secondary' : 'bg-warm-cream'
                      }`}
                    >
                      Soft Skin {proEffects.skinSmooth ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-label-sm font-label">
                    <div className="flex items-center gap-1">
                      <span>Intensitas:</span>
                      {(['low', 'medium', 'max'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLightingIntensity(lvl)}
                          className={`px-2 py-0.5 rounded-full border border-caramel-brown ${
                            lightingIntensity === lvl ? 'bg-primary-container' : 'bg-warm-cream'
                          }`}
                        >
                          {lvl === 'low' ? 'Redup' : lvl === 'medium' ? 'Sedang' : 'Terang'}
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 flex-1 min-w-[160px]">
                      <span>Exposure {exposure}%</span>
                      <input
                        type="range"
                        min={85}
                        max={130}
                        value={exposure}
                        onChange={(e) => setExposure(Number(e.target.value))}
                        className="flex-1"
                      />
                    </label>
                  </div>
                </div>
              )}

              {activeToolDrawer === 'filters' && (
                <div className="cheezu-drawer-up absolute inset-x-3 bottom-3 z-20 bg-butter-white border-2 border-caramel-brown rounded-xl p-3 shadow-[0_4px_0_#4A3B32] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm">9 Filter Smartphone</span>
                    <button
                      type="button"
                      onClick={() => setActiveToolDrawer('none')}
                      className="font-label text-label-sm underline"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterId(f.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                          filterId === f.id ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-caramel-brown"
                          style={{ backgroundColor: f.swatchHex }}
                        />
                        <span>{f.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeToolDrawer === 'stickers' && (
                <div className="cheezu-drawer-up absolute inset-x-3 bottom-3 z-20 bg-butter-white border-2 border-caramel-brown rounded-xl p-3 shadow-[0_4px_0_#4A3B32] flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-title-sm">
                      Stiker (Ketuk untuk tempel otomatis atau seret ke bingkai)
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveToolDrawer('none')}
                      className="font-label text-label-sm underline shrink-0"
                    >
                      Tutup
                    </button>
                  </div>
                  <StickerPaletteGrid
                    compact
                    cmsStickers={cmsStickers}
                    onDragStartSticker={() => setRightTab('frame-stickers')}
                    onPickSticker={(payload) => {
                      addSticker(payload);
                      setRightTab('frame-stickers');
                      showBoothNotice('Stiker ditambahkan ke bingkai.');
                    }}
                  />
                </div>
              )}
            </div>
          </section>

          {/* ==================== RIGHT COLUMN (5 cols): TATA LETAK + SLOTS + ALWAYS-VISIBLE SHUTTER ==================== */}
          <aside
            aria-label="Kontrol Slot dan Shutter"
            className="lg:col-span-5 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-sm lg:p-gutter-md flex flex-col justify-between gap-2.5 min-h-0"
          >
            {/* Top: Active Layout Summary + Slot/Sticker View Switcher */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                {getLayoutLabel(frame.overlayUrl ? frame.layoutType : layout)} · {totalSlots} Foto
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRightTab('slots')}
                  className={`px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                    rightTab === 'slots' ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream'
                  }`}
                >
                  Slot ({filledCount}/{totalSlots})
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('frame-stickers')}
                  className={`px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                    rightTab === 'frame-stickers'
                      ? 'bg-cheddar-yellow text-on-primary'
                      : 'bg-warm-cream'
                  }`}
                >
                  Bingkai &amp; Stiker
                </button>
              </div>
            </div>

            {/* Middle: Compact 2-Column Slots Grid OR Interactive Frame + Stickers Preview */}
            <div className="flex-1 min-h-[160px] overflow-y-auto pr-0.5">
              {rightTab === 'slots' ? (
                <div className="grid grid-cols-2 gap-2 h-full content-start">
                  {slots.map((photo, slotIndex) => {
                    const isCurrent = slotIndex === activeSlot;
                    return (
                      <div
                        key={slotIndex}
                        className={`relative aspect-[4/3] rounded-lg border-2 overflow-hidden flex flex-col items-center justify-center transition-colors group ${
                          isCurrent
                            ? 'border-cheddar-yellow ring-2 ring-primary-container bg-primary-container/50'
                            : photo
                              ? 'border-caramel-brown bg-butter-white'
                              : 'border-dashed border-caramel-brown bg-warm-cream hover:bg-surface-container'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isShooting) return;
                            setActiveSlot(slotIndex);
                          }}
                          aria-label={
                            photo
                              ? `Pilih Slot ${slotIndex + 1} untuk foto ulang`
                              : `Pilih Slot ${slotIndex + 1}`
                          }
                          className="w-full h-full flex flex-col items-center justify-center text-center"
                        >
                          {photo ? (
                            <>
                              <img
                                src={photo}
                                alt={`Slot ${slotIndex + 1}`}
                                className="cheezu-slot-reveal w-full h-full object-cover"
                                style={{ filter: activeFilter.cssFilter }}
                              />
                              <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-butter-white/90 border border-caramel-brown font-label text-[10px] text-caramel-brown">
                                {isCurrent ? `Aktif · #${slotIndex + 1}` : `#${slotIndex + 1}`}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-label text-label-sm text-on-surface-variant">
                                {isCurrent ? `Slot ${slotIndex + 1} (Aktif)` : 'Kosong'}
                              </span>
                              <span className="font-body text-[11px] text-on-surface-variant">
                                Slot {slotIndex + 1}
                              </span>
                            </>
                          )}
                        </button>
                        {photo && (
                          <>
                            <button
                              type="button"
                              disabled={isShooting}
                              onClick={(e) => {
                                e.stopPropagation();
                                setCropTarget({ slotIndex, src: photo });
                              }}
                              title={`Crop & geser posisi Slot ${slotIndex + 1}`}
                              aria-label={`Crop posisi foto Slot ${slotIndex + 1}`}
                              className="cheezu-press absolute top-1.5 right-8 w-6 h-6 rounded-full bg-butter-white text-caramel-brown border border-caramel-brown hover:bg-primary-container flex items-center justify-center shadow-sm"
                            >
                              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                crop
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={isShooting}
                              onClick={(e) => {
                                e.stopPropagation();
                                clearSlotWithUndo(slotIndex);
                              }}
                              title={`Hapus & foto ulang Slot ${slotIndex + 1}`}
                              aria-label={`Hapus Slot ${slotIndex + 1}`}
                              className="cheezu-press absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-butter-white text-caramel-brown border border-caramel-brown hover:bg-error-container flex items-center justify-center shadow-sm"
                            >
                              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                close
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-1">
                  {frame.overlayUrl ? (
                    <div
                      ref={stripStageRef}
                      onPointerMove={handleStickerPointerMove}
                      onPointerUp={() => setDraggingUid(null)}
                      onPointerLeave={() => setDraggingUid(null)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setStickerDropHover(true);
                      }}
                      onDragLeave={() => setStickerDropHover(false)}
                      onDrop={handleDropStickerOnStage}
                      className={`relative ${
                        (frame.canvasWidth ?? 600) / Math.max(1, frame.canvasHeight ?? 1800) >= 0.9
                          ? 'w-full max-w-[280px]'
                          : (frame.canvasWidth ?? 600) / Math.max(1, frame.canvasHeight ?? 1800) >= 0.58
                            ? 'w-56'
                            : 'w-44'
                      } border-2 border-caramel-brown rounded-lg overflow-hidden bg-butter-white touch-none ${
                        stickerDropHover ? 'ring-4 ring-cheddar-yellow' : ''
                      }`}
                      style={{
                        aspectRatio: `${frame.canvasWidth ?? 600} / ${frame.canvasHeight ?? 1800}`,
                      }}
                    >
                      {canvaSlots.slice(0, totalSlots).map((slot, idx) => (
                        <img
                          key={idx}
                          src={slots[idx] ?? DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length]}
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
                        className="pointer-events-none relative z-10 w-full h-full object-contain"
                      />
                      {renderBoothStickersLayer()}
                    </div>
                  ) : (
                    <div
                      ref={stripStageRef}
                      onPointerMove={handleStickerPointerMove}
                      onPointerUp={() => setDraggingUid(null)}
                      onPointerLeave={() => setDraggingUid(null)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setStickerDropHover(true);
                      }}
                      onDragLeave={() => setStickerDropHover(false)}
                      onDrop={handleDropStickerOnStage}
                      className={`relative border-2 border-caramel-brown rounded-lg p-2 flex flex-col gap-1.5 touch-none ${
                        layout === 'horizontal'
                          ? 'w-full max-w-[300px]'
                          : layout === '1x1-landscape' || layout === 'grid-2x2' || layout === 'grid-2x3'
                            ? 'w-56'
                            : layout === '1x1-portrait'
                              ? 'w-48'
                              : 'w-40'
                      } ${stickerDropHover ? 'ring-4 ring-cheddar-yellow' : ''}`}
                      style={getFramePatternCss(activeBgHex, customPattern)}
                    >
                      {renderBoothStickersLayer()}
                      <div
                        className={
                          layout === 'horizontal'
                            ? 'grid grid-cols-4 gap-1'
                            : layout === 'grid-2x2' || layout === 'grid-2x3'
                              ? 'grid grid-cols-2 gap-1'
                              : 'flex flex-col gap-1'
                        }
                      >
                        {slots.map((photo, idx) => (
                          <img
                            key={idx}
                            src={photo ?? DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length]}
                            alt={`Slot ${idx + 1}`}
                            draggable={false}
                            className={`w-full object-cover rounded-sm border border-caramel-brown bg-butter-white ${
                              layout === 'horizontal' || layout === '1x1-portrait'
                                ? 'aspect-[3/4]'
                                : 'aspect-[4/3]'
                            } ${photo ? '' : 'opacity-50'}`}
                            style={{ filter: activeFilter.cssFilter }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[10px]" style={{ color: activeTextHex }}>
                        <span className="font-display truncate">{frame.footerLabel}</span>
                        <span className="font-label">{frame.footerRight}</span>
                      </div>
                    </div>
                  )}

                  {selectedSticker && (
                    <StickerInspector
                      compact
                      sticker={selectedSticker}
                      onUpdate={updateStickerTransform}
                      onRemove={(uid) => {
                        removeSticker(uid);
                        setSelectedStickerUid(null);
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Bottom: Timer Switch + ALWAYS-VISIBLE Shutter & Upload + Lanjut Edit */}
            <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant shrink-0">
              {/* Timer + Auto Combo Segmented Bar */}
              <div className="flex items-center gap-1.5">
                <div className="flex-1 grid grid-cols-3 bg-warm-cream border-2 border-caramel-brown rounded-full p-0.5">
                  {(
                    [
                      { sec: 0, label: 'Langsung' },
                      { sec: 3, label: '3 dtk' },
                      { sec: 5, label: '5 dtk' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.sec}
                      type="button"
                      disabled={isShooting}
                      onClick={() => setTimerSec(t.sec)}
                      className={`py-1 rounded-full font-label text-label-sm transition-colors ${
                        timerSec === t.sec
                          ? 'bg-butter-white text-caramel-brown border border-caramel-brown shadow-sm'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={isShooting}
                  onClick={() => setAutoCombo((v) => !v)}
                  title="Jepret beruntun otomatis sampai semua slot penuh"
                  className={`px-3 py-1.5 rounded-full border-2 border-caramel-brown font-label text-label-sm whitespace-nowrap ${
                    autoCombo ? 'bg-primary-container text-on-primary-container' : 'bg-warm-cream'
                  }`}
                >
                  {autoCombo ? 'Otomatis ON' : '1 Foto'}
                </button>
              </div>

              {/* Primary Shutter CTA (prioritizes Lanjut Edit when all slots are filled) */}
              {filledCount === totalSlots && !isShooting ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveAndProceed}
                    className="cheezu-press flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:shadow-[0_1px_0_#4A3B32]"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      check_circle
                    </span>
                    <span className="font-label text-label-lg">Lanjut Edit Hasil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCapture(true)}
                    title={`Foto ulang Slot ${displayPhotoNum}`}
                    className="cheezu-press min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:shadow-[0_1px_0_#4A3B32]"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      photo_camera
                    </span>
                    <span className="font-label text-label-md">Ulang #{displayPhotoNum}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isShooting}
                  onClick={() => void handleCapture(false)}
                  className="cheezu-press w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="font-label text-label-lg">
                    {isShooting
                      ? `Mengambil Foto ${displayPhotoNum} / ${totalSlots}...`
                      : autoCombo && remainingCount > 0
                        ? `Say Cheezu! (Otomatis ${remainingCount} Foto)`
                        : `Ambil Foto ${displayPhotoNum} / ${totalSlots}`}
                  </span>
                </button>
              )}

              {/* Upload Foto + Lanjut Edit + Ulangi Row */}
              <input
                ref={activeUploadInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleFileUpload(activeSlot, e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isShooting}
                  onClick={() => activeUploadInputRef.current?.click()}
                  className="cheezu-press flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container font-label text-label-md"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    add_photo_alternate
                  </span>
                  <span>Unggah ke #{displayPhotoNum}</span>
                </button>

                {filledCount < totalSlots && (
                  <button
                    type="button"
                    disabled={isShooting}
                    onClick={handleSaveAndProceed}
                    className="cheezu-press flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown hover:bg-matcha-green font-label text-label-md"
                  >
                    <span>Simpan &amp; Edit</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isShooting || filledCount === 0}
                  onClick={resetSlots}
                  title="Ulangi semua foto"
                  className="cheezu-press min-h-[40px] px-3 py-1.5 rounded-full bg-warm-cream border-2 border-caramel-brown hover:bg-surface-container font-label text-label-sm disabled:opacity-40"
                >
                  Ulangi
                </button>
              </div>

              <p className="text-center font-body text-[12px] text-on-surface-variant">
                {remainingCount > 0
                  ? `Sisa ${remainingCount} dari ${totalSlots} slot kosong · ketuk slot untuk pilih, tombol × untuk hapus`
                  : 'Semua slot terisi! Klik Lanjut Edit Hasil atau pilih nomor slot untuk foto ulang.'}
              </p>

              {/* Bottom LDR Room Quick Invite Card (matches reference layout) */}
              <Link
                href="/ldr"
                className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown hover:bg-secondary-container transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-secondary-container border border-caramel-brown flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]">group</span>
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-label-md text-caramel-brown truncate">
                      Foto bareng dari mana saja
                    </p>
                    <p className="font-body text-[11px] text-on-surface-variant truncate">
                      Undang teman lewat link untuk foto satu strip berdua.
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px] shrink-0">chevron_right</span>
              </Link>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Sticky Bottom Shutter Bar (< lg) so shutter is ALWAYS reachable */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-butter-white border-t-2 border-caramel-brown px-3 py-2.5 flex items-center gap-2 shadow-[0_-4px_0_#E6D8C5]">
        <button
          type="button"
          disabled={isShooting}
          onClick={() => setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 5 : 0))}
          className="cheezu-press min-h-[44px] px-3 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm shrink-0 tabular-nums"
        >
          {timerSec === 0 ? 'Instan' : `${timerSec} dtk`}
        </button>

        {filledCount === totalSlots && !isShooting ? (
          <>
            <button
              type="button"
              onClick={handleSaveAndProceed}
              className="cheezu-press flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                check_circle
              </span>
              <span>Lanjut Edit</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCapture(true)}
              className="cheezu-press min-h-[44px] px-3.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-sm shrink-0"
            >
              Ulang #{displayPhotoNum}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={isShooting}
              onClick={() => void handleCapture(false)}
              className="cheezu-press flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] disabled:opacity-60 font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                photo_camera
              </span>
              <span>
                {isShooting
                  ? `Foto ${displayPhotoNum}/${totalSlots}...`
                  : autoCombo && remainingCount > 0
                    ? `Otomatis (${remainingCount}x)`
                    : `Ambil ${displayPhotoNum}/${totalSlots}`}
              </span>
            </button>

            <button
              type="button"
              disabled={isShooting}
              onClick={handleSaveAndProceed}
              className="cheezu-press min-h-[44px] px-3.5 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-sm shrink-0"
            >
              Selesai
            </button>
          </>
        )}
      </div>

      {/* Floating Undo Slot Delete / Sticker Feedback Toast */}
      {(deletedSlotUndo || boothNotice) && (
        <div className="fixed bottom-20 lg:bottom-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="cheezu-toast pointer-events-auto inline-flex items-center gap-3 px-4 py-2 rounded-full bg-caramel-brown text-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] font-label text-label-sm"
          >
            {deletedSlotUndo ? (
              <>
                <span>Foto Slot {deletedSlotUndo.index + 1} dihapus</span>
                <button
                  type="button"
                  onClick={handleUndoSlotDelete}
                  className="px-2.5 py-0.5 rounded-full bg-cheddar-yellow text-on-primary font-label text-label-sm"
                >
                  Batalkan
                </button>
              </>
            ) : (
              <span>{boothNotice}</span>
            )}
          </div>
        </div>
      )}
      <PhotoCropModal
        imageSrc={cropTarget?.src ?? null}
        slotNumber={(cropTarget?.slotIndex ?? 0) + 1}
        aspectRatio={cropTarget ? getSlotAspectRatio(cropTarget.slotIndex) : 4 / 3}
        onCancel={() => setCropTarget(null)}
        onApply={(cropped) => {
          if (cropTarget) {
            setSlotPhoto(cropTarget.slotIndex, cropped);
          }
          setCropTarget(null);
        }}
      />
    </div>
  );
}
