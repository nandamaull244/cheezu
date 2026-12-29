'use client';

import React from 'react';
import { getDefaultSlotsForLayout, type FrameTheme, type LayoutType } from '@cheezu/image-engine';
import { DEFAULT_SAMPLE_PHOTOS } from '@/context/StudioContext';

interface FramePreviewCardProps {
  frame: FrameTheme;
  samplePhotos?: string[];
  className?: string;
  compact?: boolean;
}

/**
 * Renders an authentic preview of either a Canva PNG overlay frame (with sample photos
 * positioned inside its transparent slots) or a procedural Cheezu frame strip/grid.
 */
export function FramePreviewCard({
  frame,
  samplePhotos = DEFAULT_SAMPLE_PHOTOS,
  className = '',
  compact = false,
}: FramePreviewCardProps) {
  const layoutType = (frame.layoutType || 'strip-1x4') as LayoutType;
  const slots =
    frame.slots && frame.slots.length > 0
      ? frame.slots
      : getDefaultSlotsForLayout(layoutType);

  if (frame.overlayUrl) {
    const canvasW = frame.canvasWidth || 600;
    const canvasH = frame.canvasHeight || 1800;
    const targetH = compact ? 220 : 300;
    const previewWidthPx = Math.max(48, Math.round(targetH * (canvasW / canvasH)));
    return (
      <div
        className={`relative mx-auto overflow-hidden rounded-lg border-2 border-caramel-brown bg-warm-cream ${className}`}
        style={{
          width: `min(100%, ${previewWidthPx}px)`,
          aspectRatio: `${canvasW} / ${canvasH}`,
        }}
      >
        {slots.map((slot, idx) => (
          <div
            key={idx}
            className="absolute overflow-hidden bg-surface-container"
            style={{
              left: `${slot.x * 100}%`,
              top: `${slot.y * 100}%`,
              width: `${slot.width * 100}%`,
              height: `${slot.height * 100}%`,
              transform: slot.rotationDeg ? `rotate(${slot.rotationDeg}deg)` : undefined,
            }}
          >
            <img
              src={samplePhotos[idx % samplePhotos.length]}
              alt={`Contoh foto ${idx + 1}`}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
        <img
          src={frame.overlayUrl}
          alt={frame.name}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none z-10"
        />
      </div>
    );
  }

  const isGrid2x2 = layoutType === 'grid-2x2';
  const isSinglePortrait = layoutType === '1x1-portrait';
  const isSingle = layoutType === '1x1-landscape' || isSinglePortrait;
  const count = isSingle ? 1 : frame.slotCount || (layoutType === 'strip-1x3' ? 3 : 4);

  return (
    <div
      className={`w-full rounded-lg border-2 border-caramel-brown ${
        compact ? 'p-1.5 gap-1' : 'p-2.5 gap-2'
      } flex flex-col justify-between ${className}`}
      style={{ backgroundColor: frame.frameBgHex || '#FAF6F0' }}
    >
      <div className={isGrid2x2 ? 'grid grid-cols-2 gap-1.5' : 'flex flex-col gap-1.5'}>
        {Array.from({ length: count }).map((_, idx) => (
          <img
            key={idx}
            src={samplePhotos[idx % samplePhotos.length]}
            alt={`${frame.name} ${idx + 1}`}
            className={`w-full ${
              isSinglePortrait
                ? 'aspect-[3/4]'
                : compact
                  ? 'aspect-[4/3]'
                  : isGrid2x2
                    ? 'aspect-square'
                    : 'aspect-[4/3]'
            } object-cover rounded-sm border border-caramel-brown`}
            style={{ backgroundColor: frame.innerBgHex || '#FFFDF9' }}
          />
        ))}
      </div>
      {!compact && (
        <div
          className="flex items-center justify-between pt-1 px-0.5"
          style={{ color: frame.textColorHex || '#4A3B32' }}
        >
          <span className="font-display text-[11px] truncate">{frame.footerLabel || 'cheezu'}</span>
          <span className="font-label text-[10px] opacity-80 shrink-0">
            {frame.footerRight || `${count} CUTS`}
          </span>
        </div>
      )}
    </div>
  );
}
