'use client';

import React from 'react';
import type { PlacedSticker } from '@cheezu/image-engine';
import { STICKER_DEFINITIONS, StickerSvg } from '@cheezu/ui-kit';
import type { CmsStickerAsset } from '@/lib/api';

const STICKER_DRAG_MIME = 'application/x-cheezu-sticker';

export function parseDroppedSticker(
  e: React.DragEvent<HTMLDivElement>,
  container: HTMLDivElement | null
): { payload: { stickerId?: PlacedSticker['stickerId']; imageUrl?: string }; x: number; y: number } | null {
  const raw = e.dataTransfer.getData(STICKER_DRAG_MIME);
  if (!raw || !container) return null;
  const rect = container.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  try {
    const payload = JSON.parse(raw) as {
      stickerId?: PlacedSticker['stickerId'];
      imageUrl?: string;
    };
    return {
      payload,
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  } catch {
    return null;
  }
}

export function StickerStageLayer({
  stickers,
  selectedUid,
  onSelect,
  onStartDrag,
  onRemove,
  sizeClass = 'w-8 h-8',
  zIndexClass = 'z-20',
}: {
  stickers: PlacedSticker[];
  selectedUid: string | null;
  onSelect: (uid: string | null) => void;
  onStartDrag: (uid: string) => void;
  onRemove: (uid: string) => void;
  sizeClass?: string;
  zIndexClass?: string;
}) {
  return (
    <>
      {stickers.map((sticker) => {
        const scale = sticker.scale ?? 1;
        const isSelected = selectedUid === sticker.uid;
        return (
          <div
            key={sticker.uid}
            role="button"
            tabIndex={0}
            aria-label="Seret atau gunakan Delete untuk hapus stiker"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelect(sticker.uid);
              onStartDrag(sticker.uid);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                onRemove(sticker.uid);
                if (isSelected) onSelect(null);
              }
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing group ${zIndexClass} rounded-md p-0.5 select-none ${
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
                className={`${sizeClass} object-contain drop-shadow-sm`}
              />
            ) : sticker.stickerId ? (
              <StickerSvg id={sticker.stickerId} className={`${sizeClass} drop-shadow-sm`} />
            ) : null}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(sticker.uid);
                if (isSelected) onSelect(null);
              }}
              aria-label="Hapus stiker"
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-caramel-brown text-butter-white text-[10px] flex items-center justify-center"
            >
              ×
            </button>
          </div>
        );
      })}
    </>
  );
}

export function StickerPaletteGrid({
  cmsStickers,
  onPickSticker,
  onDragStartSticker,
  compact = false,
}: {
  cmsStickers: CmsStickerAsset[];
  onPickSticker: (payload: { stickerId?: PlacedSticker['stickerId']; imageUrl?: string }) => void;
  onDragStartSticker?: () => void;
  compact?: boolean;
}) {
  const iconSize = compact ? 'w-7 h-7' : 'w-8 h-8';
  const gridClass = compact
    ? 'grid grid-cols-5 sm:grid-cols-8 gap-1.5'
    : 'grid grid-cols-4 sm:grid-cols-8 gap-gutter-sm';
  const btnClass = compact
    ? 'cheezu-press cursor-grab active:cursor-grabbing bg-warm-cream hover:bg-primary-container border border-caramel-brown rounded-lg p-1 flex items-center justify-center'
    : 'cheezu-press cursor-grab active:cursor-grabbing bg-warm-cream hover:bg-primary-container border-2 border-caramel-brown rounded-lg p-1.5 flex items-center justify-center aspect-square';

  return (
    <div className={gridClass}>
      {STICKER_DEFINITIONS.map((st) => (
        <button
          key={st.id}
          type="button"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(STICKER_DRAG_MIME, JSON.stringify({ stickerId: st.id }));
            onDragStartSticker?.();
          }}
          onClick={() => onPickSticker({ stickerId: st.id })}
          title={`Tarik atau klik ${st.label}`}
          className={btnClass}
        >
          <StickerSvg id={st.id} className={`${iconSize} pointer-events-none`} />
        </button>
      ))}
      {cmsStickers.map((st) => (
        <button
          key={st.id}
          type="button"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(STICKER_DRAG_MIME, JSON.stringify({ imageUrl: st.imageUrl }));
            onDragStartSticker?.();
          }}
          onClick={() => onPickSticker({ imageUrl: st.imageUrl })}
          title={`Tarik atau klik ${st.name}`}
          className={btnClass}
        >
          <img
            src={st.imageUrl}
            alt={st.name}
            draggable={false}
            className={`${iconSize} object-contain pointer-events-none`}
          />
        </button>
      ))}
    </div>
  );
}

export function StickerInspector({
  sticker,
  onUpdate,
  onRemove,
  compact = false,
}: {
  sticker: PlacedSticker;
  onUpdate: (uid: string, patch: { scale?: number; rotationDeg?: number }) => void;
  onRemove: (uid: string) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'w-full bg-warm-cream border border-caramel-brown rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-label'
          : 'w-full bg-warm-cream border-2 border-caramel-brown rounded-lg p-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm font-label text-label-sm'
      }
    >
      {!compact && <span className="text-caramel-brown">Stiker Terpilih:</span>}
      <label className="flex items-center gap-1.5">
        <span>Ukuran</span>
        <input
          type="range"
          min={0.5}
          max={2.2}
          step={0.1}
          value={sticker.scale ?? 1}
          onChange={(e) => onUpdate(sticker.uid, { scale: Number(e.target.value) })}
          className={compact ? 'w-16' : undefined}
        />
      </label>
      <label className="flex items-center gap-1.5">
        <span>Putar</span>
        <input
          type="range"
          min={-45}
          max={45}
          step={compact ? 3 : 5}
          value={sticker.rotationDeg}
          onChange={(e) => onUpdate(sticker.uid, { rotationDeg: Number(e.target.value) })}
          className={compact ? 'w-16' : undefined}
        />
      </label>
      <button
        type="button"
        onClick={() => onRemove(sticker.uid)}
        className="px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container border border-caramel-brown"
      >
        Hapus
      </button>
    </div>
  );
}
