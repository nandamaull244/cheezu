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

/** Renders a Cheezu sticker vector icon by ID. */
export function StickerSvg({
  id,
  className = 'w-8 h-8',
}: {
  id: StickerId;
  className?: string;
}) {
  switch (id) {
    case 'cheese':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M6 25L18 7L31 21L28 28H8L6 25Z"
            fill="#F59E0B"
            stroke="#4A3B32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="20" r="1.5" fill="#4A3B32" />
          <circle cx="21" cy="20" r="1.5" fill="#4A3B32" />
          <path d="M16.5 23C17.5 24 18.5 24 19.5 23" stroke="#4A3B32" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="24" cy="16" r="1.8" fill="#FFDDB8" />
        </svg>
      );
    case 'daisy':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <circle cx="18" cy="9" r="4" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="1.8" />
          <circle cx="26.5" cy="15" r="4" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="1.8" />
          <circle cx="23.5" cy="24.5" r="4" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="1.8" />
          <circle cx="12.5" cy="24.5" r="4" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="1.8" />
          <circle cx="9.5" cy="15" r="4" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="1.8" />
          <circle cx="18" cy="18" r="4.5" fill="#F59E0B" stroke="#4A3B32" strokeWidth="1.8" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M18 5L21 15L31 18L21 21L18 31L15 21L5 18L15 15L18 5Z"
            fill="#F59E0B"
            stroke="#4A3B32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'heart':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M18 28.5C18 28.5 7 21.5 7 14C7 10.6 9.6 8 13 8C15.1 8 17 9.1 18 10.8C19 9.1 20.9 8 23 8C26.4 8 29 10.6 29 14C29 21.5 18 28.5 18 28.5Z"
            fill="#F28482"
            stroke="#4A3B32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'cat-ears':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M7 24L10 10L16 16H20L26 10L29 24C29 27 24 29 18 29C12 29 7 27 7 24Z"
            fill="#FFFDF9"
            stroke="#4A3B32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="14.5" cy="21.5" r="1.5" fill="#4A3B32" />
          <circle cx="21.5" cy="21.5" r="1.5" fill="#4A3B32" />
        </svg>
      );
    case 'ribbon':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M18 18C14 12 7 11 7 16C7 21 14 20 18 18ZM18 18C22 12 29 11 29 16C29 21 22 20 18 18Z"
            fill="#F28482"
            stroke="#4A3B32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="3" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="2" />
        </svg>
      );
    case 'matcha':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M11 14H25L23 29H13L11 14Z"
            fill="#84A98C"
            stroke="#4A3B32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18 6V14" stroke="#4A3B32" strokeWidth="2" strokeLinecap="round" />
          <rect x="10" y="12" width="16" height="3" rx="1.5" fill="#FFFDF9" stroke="#4A3B32" strokeWidth="2" />
        </svg>
      );
    case 'star':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="11" fill="#FFDDB8" stroke="#4A3B32" strokeWidth="2" />
          <circle cx="14.5" cy="16" r="1.5" fill="#4A3B32" />
          <circle cx="21.5" cy="16" r="1.5" fill="#4A3B32" />
          <path d="M14.5 21C16 23 20 23 21.5 21" stroke="#4A3B32" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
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
