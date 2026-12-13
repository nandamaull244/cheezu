'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  getDefaultSlotsForLayout,
  type FrameSlotCoord,
  type LayoutType,
} from '@cheezu/image-engine';
import { DEFAULT_SAMPLE_PHOTOS } from '@/context/StudioContext';

type DragMode =
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'draw';

interface DragSession {
  mode: DragMode;
  slotIndex: number;
  startClientX: number;
  startClientY: number;
  originSlot: FrameSlotCoord;
  drawStartNorm?: { x: number; y: number };
}

interface VisualSlotCropperProps {
  overlayDataUrl: string | null;
  canvasDims: { width: number; height: number };
  slots: FrameSlotCoord[];
  selectedSlotIdx: number;
  onSelectSlot: (idx: number) => void;
  onChangeSlots: (nextSlots: FrameSlotCoord[]) => void;
  onUploadFile: (file: File) => void | Promise<void>;
  onAutoDetect: () => void | Promise<void>;
  onResetPreset: (layout: LayoutType) => void;
}

const MIN_SLOT_SIZE = 0.06;

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function round3(val: number) {
  return Math.round(val * 1000) / 1000;
}

export function VisualSlotCropper({
  overlayDataUrl,
  canvasDims,
  slots,
  selectedSlotIdx,
  onSelectSlot,
  onChangeSlots,
  onUploadFile,
  onAutoDetect,
  onResetPreset,
}: VisualSlotCropperProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [showSamplePhotos, setShowSamplePhotos] = useState(true);
  const [drawHintMode, setDrawHintMode] = useState(false);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  useEffect(() => {
    if (!dragSession) return;

    const handlePointerMove = (ev: PointerEvent) => {
      const box = canvasRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0 || box.height <= 0) return;

      const dx = (ev.clientX - dragSession.startClientX) / box.width;
      const dy = (ev.clientY - dragSession.startClientY) / box.height;
      const orig = dragSession.originSlot;

      if (dragSession.mode === 'draw' && dragSession.drawStartNorm) {
        const curX = clamp((ev.clientX - box.left) / box.width, 0, 1);
        const curY = clamp((ev.clientY - box.top) / box.height, 0, 1);
        const x = Math.min(dragSession.drawStartNorm.x, curX);
        const y = Math.min(dragSession.drawStartNorm.y, curY);
        const w = Math.max(MIN_SLOT_SIZE, Math.abs(curX - dragSession.drawStartNorm.x));
        const h = Math.max(MIN_SLOT_SIZE, Math.abs(curY - dragSession.drawStartNorm.y));
        const updated: FrameSlotCoord = {
          x: round3(clamp(x, 0, 1 - MIN_SLOT_SIZE)),
          y: round3(clamp(y, 0, 1 - MIN_SLOT_SIZE)),
          width: round3(Math.min(w, 1 - x)),
          height: round3(Math.min(h, 1 - y)),
          rotationDeg: orig.rotationDeg ?? 0,
        };
        onChangeSlots(
          slotsRef.current.map((s, i) => (i === dragSession.slotIndex ? updated : s))
        );
        return;
      }

      let nextX = orig.x;
      let nextY = orig.y;
      let nextW = orig.width;
      let nextH = orig.height;

      if (dragSession.mode === 'move') {
        nextX = clamp(orig.x + dx, 0, 1 - orig.width);
        nextY = clamp(orig.y + dy, 0, 1 - orig.height);
        // Gentle center snap assist
        const centerX = nextX + orig.width / 2;
        if (Math.abs(centerX - 0.5) < 0.012) {
          nextX = 0.5 - orig.width / 2;
        }
      } else {
        const right = orig.x + orig.width;
        const bottom = orig.y + orig.height;

        if (dragSession.mode.includes('w')) {
          const clampedX = clamp(orig.x + dx, 0, right - MIN_SLOT_SIZE);
          nextW = right - clampedX;
          nextX = clampedX;
        }
        if (dragSession.mode.includes('e')) {
          nextW = clamp(orig.width + dx, MIN_SLOT_SIZE, 1 - orig.x);
        }
        if (dragSession.mode.includes('n')) {
          const clampedY = clamp(orig.y + dy, 0, bottom - MIN_SLOT_SIZE);
          nextH = bottom - clampedY;
          nextY = clampedY;
        }
        if (dragSession.mode.includes('s')) {
          nextH = clamp(orig.height + dy, MIN_SLOT_SIZE, 1 - orig.y);
        }
      }

      const nextSlot: FrameSlotCoord = {
        ...orig,
        x: round3(nextX),
        y: round3(nextY),
        width: round3(nextW),
        height: round3(nextH),
      };

      onChangeSlots(
        slotsRef.current.map((s, i) => (i === dragSession.slotIndex ? nextSlot : s))
      );
    };

    const handlePointerUp = () => {
      setDragSession(null);
      setDrawHintMode(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragSession, onChangeSlots]);

  const startSlotDrag = (
    e: React.PointerEvent,
    slotIndex: number,
    mode: DragMode
  ) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectSlot(slotIndex);
    setDragSession({
      mode,
      slotIndex,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originSlot: { ...slots[slotIndex] },
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawHintMode) return;
    const box = canvasRef.current?.getBoundingClientRect();
    if (!box) return;
    e.preventDefault();
    const normX = round3(clamp((e.clientX - box.left) / box.width, 0, 0.9));
    const normY = round3(clamp((e.clientY - box.top) / box.height, 0, 0.9));
    const newSlot: FrameSlotCoord = {
      x: normX,
      y: normY,
      width: 0.15,
      height: 0.15,
      rotationDeg: 0,
    };
    const nextIdx = slots.length;
    onChangeSlots([...slots, newSlot]);
    onSelectSlot(nextIdx);
    setDragSession({
      mode: 'draw',
      slotIndex: nextIdx,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originSlot: newSlot,
      drawStartNorm: { x: normX, y: normY },
    });
  };

  const handleDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setFileDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.includes('png')) {
      void onUploadFile(file);
    }
  };

  const handleDuplicateSelected = () => {
    const src = slots[selectedSlotIdx] ?? slots[0];
    if (!src) return;
    const next: FrameSlotCoord = {
      ...src,
      x: round3(clamp(src.x + 0.04, 0, 1 - src.width)),
      y: round3(clamp(src.y + 0.04, 0, 1 - src.height)),
    };
    const nextSlots = [...slots, next];
    onChangeSlots(nextSlots);
    onSelectSlot(nextSlots.length - 1);
  };

  const selectedSlot = slots[selectedSlotIdx];

  const aspect = canvasDims.width / canvasDims.height;
  // Wide aspect ratios (e.g. grid-2x2 or horizontal) get slightly wider container so handles feel spacious
  const previewMaxWidth = aspect >= 0.65 ? 360 : 250;

  return (
    <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-md text-caramel-brown">
            Visual Cropper &amp; Slot Mapper
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Geser kotak &amp; tarik titik sudut (cropper) langsung di atas PNG Canva.
          </p>
        </div>
        <span className="px-3 py-0.5 rounded-full bg-primary-container border-2 border-caramel-brown font-label text-label-sm">
          {slots.length} Slot Foto
        </span>
      </div>

      {/* Drag & Drop PNG Upload Zone */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setFileDragOver(true);
        }}
        onDragLeave={() => setFileDragOver(false)}
        onDrop={handleDropFile}
        className={`cursor-pointer w-full min-h-[54px] flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-caramel-brown transition-colors font-label text-label-md text-center ${
          fileDragOver
            ? 'bg-cheddar-yellow/35 ring-2 ring-caramel-brown'
            : 'bg-surface-container hover:bg-primary-container'
        }`}
      >
        <span className="material-symbols-outlined text-[22px]">cloud_upload</span>
        <span>
          {overlayDataUrl
            ? 'Tarik PNG baru ke sini atau klik untuk ganti'
            : 'Tarik & lepas PNG Canva ke sini atau klik untuk upload'}
        </span>
        <input
          type="file"
          accept="image/png"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onUploadFile(f);
          }}
        />
      </label>

      {/* Preset & Quick Cropper Actions */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-label text-label-sm text-on-surface-variant mr-1">Preset:</span>
        {(
          [
            'strip-1x2',
            'strip-1x3',
            'strip-1x4',
            'grid-2x2',
            'grid-2x3',
            'horizontal',
          ] as LayoutType[]
        ).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onResetPreset(preset)}
            className="px-2.5 py-1 rounded-full bg-warm-cream border border-caramel-brown font-label text-label-sm hover:bg-primary-container"
          >
            {preset}
          </button>
        ))}

        {overlayDataUrl && (
          <button
            type="button"
            onClick={() => void onAutoDetect()}
            className="px-3 py-1 rounded-full bg-matcha-green text-on-secondary border border-caramel-brown font-label text-label-sm inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[14px]">auto_fix_high</span>
            <span>Auto-Deteksi</span>
          </button>
        )}
      </div>

      {/* Interactive Cropper Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-warm-cream border-2 border-caramel-brown rounded-lg px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDrawHintMode((v) => !v)}
            className={`px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm inline-flex items-center gap-1 ${
              drawHintMode
                ? 'bg-cheddar-yellow text-on-primary'
                : 'bg-butter-white text-caramel-brown hover:bg-primary-container'
            }`}
          >
            <span className="material-symbols-outlined text-[14px]">crop_free</span>
            <span>{drawHintMode ? 'Seret di Kanvas...' : 'Gambar Slot Baru'}</span>
          </button>

          <button
            type="button"
            onClick={handleDuplicateSelected}
            className="px-2.5 py-1 rounded-full bg-butter-white border border-caramel-brown font-label text-label-sm hover:bg-primary-container inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[14px]">content_copy</span>
            <span>Duplikat Ukuran</span>
          </button>

          {slots.length > 1 && (
            <button
              type="button"
              onClick={() => {
                onChangeSlots(slots.filter((_, i) => i !== selectedSlotIdx));
                onSelectSlot(0);
              }}
              className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container border border-caramel-brown font-label text-label-sm"
            >
              Hapus Slot {selectedSlotIdx + 1}
            </button>
          )}
        </div>

        <label className="inline-flex items-center gap-1.5 cursor-pointer font-label text-label-sm">
          <input
            type="checkbox"
            checked={showSamplePhotos}
            onChange={(e) => setShowSamplePhotos(e.target.checked)}
            className="rounded border-caramel-brown"
          />
          <span>Preview Foto</span>
        </label>
      </div>

      {/* Interactive Cropper Canvas */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setFileDragOver(true);
        }}
        onDragLeave={() => setFileDragOver(false)}
        onDrop={handleDropFile}
        className={`flex justify-center bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md select-none ${
          fileDragOver ? 'ring-2 ring-cheddar-yellow' : ''
        }`}
      >
        <div
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          className={`relative border-2 border-caramel-brown overflow-hidden touch-none ${
            drawHintMode ? 'cursor-crosshair' : 'cursor-default'
          }`}
          style={{
            width: `${previewMaxWidth}px`,
            maxWidth: '100%',
            aspectRatio: `${canvasDims.width} / ${canvasDims.height}`,
            backgroundImage:
              'linear-gradient(45deg, #EFE7DA 25%, transparent 25%), linear-gradient(-45deg, #EFE7DA 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #EFE7DA 75%), linear-gradient(-45deg, transparent 75%, #EFE7DA 75%)',
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            backgroundColor: '#FAF6F0',
          }}
        >
          {/* Optional sample photos underneath the Canva PNG */}
          {showSamplePhotos &&
            slots.map((slot, idx) => (
              <div
                key={`sample-${idx}`}
                className="absolute overflow-hidden pointer-events-none"
                style={{
                  left: `${slot.x * 100}%`,
                  top: `${slot.y * 100}%`,
                  width: `${slot.width * 100}%`,
                  height: `${slot.height * 100}%`,
                }}
              >
                <img
                  src={DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length]}
                  alt=""
                  className="w-full h-full object-cover opacity-85"
                />
              </div>
            ))}

          {/* Canva PNG Frame Artwork */}
          {overlayDataUrl && (
            <img
              src={overlayDataUrl}
              alt="Preview Overlay Canva"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none z-10"
            />
          )}

          {/* Interactive Draggable + Resizable Cropper Boxes */}
          {slots.map((slot, idx) => {
            const active = selectedSlotIdx === idx;
            return (
              <div
                key={idx}
                role="button"
                tabIndex={0}
                onPointerDown={(e) => {
                  if (drawHintMode) return;
                  startSlotDrag(e, idx, 'move');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectSlot(idx);
                }}
                className={`absolute z-20 flex items-center justify-center transition-colors ${
                  active
                    ? 'border-2 border-cheddar-yellow bg-cheddar-yellow/15 shadow-[0_0_0_1px_#4A3B32] cursor-move'
                    : 'border-2 border-dashed border-caramel-brown bg-butter-white/10 hover:bg-cheddar-yellow/15 cursor-pointer'
                }`}
                style={{
                  left: `${slot.x * 100}%`,
                  top: `${slot.y * 100}%`,
                  width: `${slot.width * 100}%`,
                  height: `${slot.height * 100}%`,
                  transform: slot.rotationDeg ? `rotate(${slot.rotationDeg}deg)` : undefined,
                }}
              >
                <span
                  className={`px-2 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] pointer-events-none shadow-sm ${
                    active
                      ? 'bg-cheddar-yellow text-on-primary'
                      : 'bg-butter-white/95 text-caramel-brown'
                  }`}
                >
                  Slot {idx + 1}
                </span>

                {/* 8 Cropper Resize Handles on Active Slot */}
                {active && (
                  <>
                    {(
                      [
                        { dir: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                        { dir: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                        { dir: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                        { dir: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
                        { dir: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                        { dir: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                        { dir: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                        { dir: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
                      ] as const
                    ).map((h) => (
                      <span
                        key={h.dir}
                        onPointerDown={(e) => startSlotDrag(e, idx, h.dir)}
                        title={`Tarik sudut/sisi ${h.dir.toUpperCase()}`}
                        className={`absolute w-3.5 h-3.5 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-cheddar-yellow z-30 ${h.cls}`}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact Coordinate Readout & Micro-Input for Active Slot */}
      {selectedSlot && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-warm-cream border border-caramel-brown rounded-lg px-3 py-2 text-label-sm font-label">
          <span className="text-caramel-brown">
            Aktif: <strong>Slot {selectedSlotIdx + 1}</strong>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { label: 'X', field: 'x', val: selectedSlot.x },
                { label: 'Y', field: 'y', val: selectedSlot.y },
                { label: 'L', field: 'width', val: selectedSlot.width },
                { label: 'T', field: 'height', val: selectedSlot.height },
              ] as const
            ).map((item) => (
              <label key={item.field} className="inline-flex items-center gap-1">
                <span className="text-on-surface-variant">{item.label}</span>
                <input
                  type="number"
                  min={item.field === 'width' || item.field === 'height' ? 5 : 0}
                  max={100}
                  value={Math.round(item.val * 100)}
                  onChange={(e) => {
                    const num = clamp(Number(e.target.value) || 0, 0, 100) / 100;
                    onChangeSlots(
                      slots.map((s, i) =>
                        i === selectedSlotIdx ? { ...s, [item.field]: round3(num) } : s
                      )
                    );
                  }}
                  className="w-12 px-1.5 py-0.5 rounded bg-butter-white border border-caramel-brown text-center"
                />
                <span className="text-on-surface-variant">%</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Default preset helper note */}
      <p className="font-body text-body-sm text-on-surface-variant">
        Tip: Rapikan <strong>Slot 1</strong> dengan menarik kotak &amp; handle cropper, lalu klik{' '}
        <strong>Duplikat Ukuran</strong> untuk membuat slot lainnya dengan ukuran identik!
      </p>
    </div>
  );
}

export { getDefaultSlotsForLayout };
