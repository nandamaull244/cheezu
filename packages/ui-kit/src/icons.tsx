import React from 'react';

export type StickerId =
  | 'cheese'
  | 'daisy'
  | 'sparkle'
  | 'heart'
  | 'cat-ears'
  | 'ribbon'
  | 'matcha'
  | 'star';

export interface StickerDefinition {
  id: StickerId;
  label: string;
}

export const STICKER_DEFINITIONS: StickerDefinition[] = [
  { id: 'cheese', label: 'Cheese Slice' },
  { id: 'daisy', label: 'Daisy' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'heart', label: 'Heart' },
  { id: 'cat-ears', label: 'Cat Ears' },
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'matcha', label: 'Iced Matcha' },
  { id: 'star', label: 'Cheezu Star' },
];

/** Renders a Cheezu built-in sticker SVG asset from /stickers/<id>.svg. */
export function StickerSvg({
  id,
  className = 'w-8 h-8',
}: {
  id: StickerId;
  className?: string;
}) {
  return (
    <img
      src={`/stickers/${id}.svg`}
      alt={id}
      width={48}
      height={48}
      draggable={false}
      className={`${className} object-contain`}
    />
  );
}

/** 4 circular mascot badges displayed above the landing hero headline. */
export function HeroMascotRow() {
  return (
    <div className="flex items-center justify-center gap-gutter-md" aria-hidden="true">
      <div className="w-12 h-12 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] flex items-center justify-center -rotate-6">
        <StickerSvg id="cheese" className="w-7 h-7" />
      </div>
      <div className="w-12 h-12 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] flex items-center justify-center rotate-3">
        <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none">
          <rect x="6" y="11" width="24" height="16" rx="4" fill="#FFDDB8" stroke="#4A3B32" strokeWidth="2" />
          <path d="M13 11L15 8H21L23 11" fill="#F59E0B" stroke="#4A3B32" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="18" cy="19" r="5" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="2" />
          <circle cx="18" cy="19" r="2.2" fill="#4A3B32" />
          <circle cx="25.5" cy="14.5" r="1.3" fill="#F28482" />
        </svg>
      </div>
      <div className="w-12 h-12 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] flex items-center justify-center -rotate-3">
        <StickerSvg id="daisy" className="w-7 h-7" />
      </div>
      <div className="w-12 h-12 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] flex items-center justify-center rotate-6">
        <StickerSvg id="heart" className="w-7 h-7" />
      </div>
    </div>
  );
}

/** Crisp stylized QRIS Midtrans graphic matching the Cheezu checkout card. */
export function QrisGraphic({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="18" height="18" rx="2" stroke="#4A3B32" strokeWidth="3" fill="#FFFDF9" />
      <rect x="9" y="9" width="8" height="8" rx="1" fill="#4A3B32" />
      <rect x="42" y="4" width="18" height="18" rx="2" stroke="#4A3B32" strokeWidth="3" fill="#FFFDF9" />
      <rect x="47" y="9" width="8" height="8" rx="1" fill="#4A3B32" />
      <rect x="4" y="42" width="18" height="18" rx="2" stroke="#4A3B32" strokeWidth="3" fill="#FFFDF9" />
      <rect x="9" y="47" width="8" height="8" rx="1" fill="#4A3B32" />
      <rect x="27" y="6" width="4" height="4" fill="#4A3B32" />
      <rect x="34" y="6" width="4" height="4" fill="#4A3B32" />
      <rect x="27" y="14" width="4" height="4" fill="#4A3B32" />
      <rect x="34" y="18" width="4" height="4" fill="#4A3B32" />
      <rect x="6" y="27" width="4" height="4" fill="#4A3B32" />
      <rect x="14" y="27" width="4" height="4" fill="#4A3B32" />
      <rect x="10" y="34" width="4" height="4" fill="#4A3B32" />
      <rect x="27" y="27" width="10" height="10" rx="2" fill="#F59E0B" stroke="#4A3B32" strokeWidth="2" />
      <rect x="42" y="27" width="4" height="4" fill="#4A3B32" />
      <rect x="52" y="27" width="8" height="4" fill="#4A3B32" />
      <rect x="46" y="34" width="4" height="4" fill="#4A3B32" />
      <rect x="27" y="42" width="4" height="4" fill="#4A3B32" />
      <rect x="34" y="46" width="4" height="4" fill="#4A3B32" />
      <rect x="42" y="42" width="6" height="6" fill="#4A3B32" />
      <rect x="54" y="42" width="6" height="4" fill="#4A3B32" />
      <rect x="27" y="54" width="8" height="6" fill="#4A3B32" />
      <rect x="42" y="54" width="4" height="6" fill="#4A3B32" />
      <rect x="52" y="52" width="8" height="8" fill="#4A3B32" />
    </svg>
  );
}
