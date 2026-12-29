'use client';

import React, { useEffect, useRef, useState } from 'react';
import { clampCropValue, computeCropGeometry } from '@/lib/cropMath';

interface PhotoCropModalProps {
  imageSrc: string | null;
  slotNumber: number;
  aspectRatio: number;
  onCancel: () => void;
  onApply: (croppedDataUrl: string) => void;
}

export function PhotoCropModal({
  imageSrc,
  slotNumber,
  aspectRatio,
  onCancel,
  onApply,
}: PhotoCropModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 960, h: 720 });
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 320, h: 240 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef<{ clientX: number; clientY: number; ox: number; oy: number } | null>(
    null
  );

  // Reset crop state whenever a new image opens
  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [imageSrc, slotNumber]);

  // Measure rendered stage container accurately on mount & resize
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [imageSrc, aspectRatio]);

  useEffect(() => {
    if (!imageSrc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imageSrc, onCancel]);

  if (!imageSrc) return null;

  const safeRatio = clampCropValue(aspectRatio || 4 / 3, 0.35, 2.5);
  const geom = computeCropGeometry({
    imgWidth: naturalSize.w,
    imgHeight: naturalSize.h,
    frameWidth: stageSize.w,
    frameHeight: stageSize.h,
    zoom,
    offsetX: offset.x,
    offsetY: offset.y,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      ox: geom.panX,
      oy: geom.panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragOriginRef.current) return;
    const nextX = dragOriginRef.current.ox + (e.clientX - dragOriginRef.current.clientX);
    const nextY = dragOriginRef.current.oy + (e.clientY - dragOriginRef.current.clientY);
    const nextGeom = computeCropGeometry({
      imgWidth: naturalSize.w,
      imgHeight: naturalSize.h,
      frameWidth: stageSize.w,
      frameHeight: stageSize.h,
      zoom,
      offsetX: nextX,
      offsetY: nextY,
    });
    setOffset({ x: nextGeom.panX, y: nextGeom.panY });
  };

  const endDrag = () => {
    setDragging(false);
    dragOriginRef.current = null;
  };

  const handleConfirmCrop = () => {
    const img = imgRef.current;
    if (!img || !stageSize.w || !stageSize.h) {
      onApply(imageSrc);
      return;
    }
    const outW = safeRatio >= 1 ? 960 : Math.round(960 * safeRatio);
    const outH = safeRatio >= 1 ? Math.round(960 / safeRatio) : 960;
    const scaleToOut = outW / stageSize.w;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onApply(imageSrc);
      return;
    }
    ctx.drawImage(
      img,
      geom.dx * scaleToOut,
      geom.dy * scaleToOut,
      geom.drawW * scaleToOut,
      geom.drawH * scaleToOut
    );
    onApply(canvas.toDataURL('image/jpeg', 0.92));
  };

  // Cap preview frame height so tall portrait slots also fit comfortably inside mobile viewports
  const maxWidthPx = safeRatio < 0.85 ? 250 : 340;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-crop-title"
      className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-4"
    >
      <div className="cheezu-modal-panel w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_8px_0_#4A3B32] p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="photo-crop-title" className="font-headline text-title-lg text-caramel-brown">
              Atur &amp; Crop Foto Slot #{slotNumber}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Geser foto &amp; atur zoom agar pas di bingkai.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Batal crop foto"
            className="w-8 h-8 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center hover:bg-surface-container shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Interactive Drag-to-Position Crop Stage */}
        <div className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-3 flex items-center justify-center">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={`relative overflow-hidden rounded-lg border-2 border-cheddar-yellow bg-butter-white select-none touch-none ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              width: `min(100%, ${maxWidthPx}px)`,
              aspectRatio: `${safeRatio}`,
            }}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Foto yang akan dicrop"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                  setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                }
              }}
              className="pointer-events-none max-w-none absolute top-0 left-0"
              style={{
                width: `${geom.drawW}px`,
                height: `${geom.drawH}px`,
                transform: `translate(${geom.dx}px, ${geom.dy}px)`,
              }}
            />

            {/* Subtle rule-of-thirds guides */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
            >
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-butter-white/45" />
              ))}
            </div>
          </div>
        </div>

        {/* Zoom Slider + Reset */}
        <div className="flex items-center gap-3 bg-warm-cream border border-caramel-brown rounded-xl px-3 py-2">
          <span className="material-symbols-outlined text-[18px] text-caramel-brown" aria-hidden="true">
            zoom_in
          </span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            aria-label="Zoom foto"
            value={zoom}
            onChange={(e) => {
              const nextZoom = Number(e.target.value);
              setZoom(nextZoom);
              const nextGeom = computeCropGeometry({
                imgWidth: naturalSize.w,
                imgHeight: naturalSize.h,
                frameWidth: stageSize.w,
                frameHeight: stageSize.h,
                zoom: nextZoom,
                offsetX: offset.x,
                offsetY: offset.y,
              });
              setOffset({ x: nextGeom.panX, y: nextGeom.panY });
            }}
            className="flex-1 accent-caramel-brown"
          />
          <span className="font-label text-label-sm tabular-nums w-10 text-right">
            {zoom.toFixed(1)}x
          </span>
          {(zoom > 1 || geom.panX !== 0 || geom.panY !== 0) && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              className="px-2.5 py-0.5 rounded-full bg-butter-white border border-caramel-brown font-label text-[11px] hover:bg-primary-container"
            >
              Reset
            </button>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="cheezu-press px-4 py-2.5 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown font-label text-label-md hover:bg-surface-container"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmCrop}
            className="cheezu-press px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md hover:bg-primary-container"
          >
            Terapkan ke Slot #{slotNumber}
          </button>
        </div>
      </div>
    </div>
  );
}
