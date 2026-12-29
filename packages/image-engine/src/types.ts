import type { StickerId } from '@cheezu/ui-kit';

export type LayoutType =
  | '1x1-landscape'
  | '1x1-portrait'
  | 'strip-1x2'
  | 'strip-1x3'
  | 'strip-1x4'
  | 'horizontal'
  | 'grid-2x2'
  | 'grid-2x3'
  | 'custom';

export type FramePatternId =
  | 'solid'
  | 'polkadot'
  | 'gingham'
  | 'stripes'
  | 'paper-grain'
  | 'stars';

export interface FramePatternOption {
  id: FramePatternId;
  name: string;
  description: string;
}

export type FilterId =
  | 'original'
  | 'vivid'
  | 'natural-glow'
  | 'warm-latte'
  | 'seoul-soft'
  | 'golden-film'
  | 'retro-90s'
  | 'dramatic-bw'
  | 'soft-mono';

export type FrameCategory =
  | 'Classic Strips'
  | 'Korea'
  | 'Retro'
  | 'Minimalis'
  | 'Birthday'
  | 'Event'
  | 'Wedding'
  | 'Special Formats';

export interface FrameSlotCoord {
  /** Normalized X (0..1) from left edge of canvas */
  x: number;
  /** Normalized Y (0..1) from top edge of canvas */
  y: number;
  /** Normalized width (0..1) */
  width: number;
  /** Normalized height (0..1) */
  height: number;
  /** Optional tilt angle in degrees */
  rotationDeg?: number;
}

export interface FrameTheme {
  id: string;
  name: string;
  category: string;
  layoutType?: LayoutType;
  slotCount?: number;
  canvasWidth?: number;
  canvasHeight?: number;
  slots?: FrameSlotCoord[] | null;
  overlayUrl?: string | null;
  isPremium: boolean;
  price: number;
  badgeText: string;
  frameBgHex: string;
  innerBgHex: string;
  textColorHex: string;
  footerLabel: string;
  footerRight: string;
  showOnLanding?: boolean;
  allowUserCustom?: boolean;
}

export type StudioLightingId =
  | 'warm-ring'
  | 'softbox'
  | 'golden-hour'
  | 'sunset-glow'
  | 'off';

export interface StudioLightingOption {
  id: StudioLightingId;
  name: string;
  shortName: string;
  description: string;
  ringColor: string;
  glowColor: string;
  tintOverlay: string;
}

export interface ProEffectSettings {
  skinSmooth: boolean;
  bloomGlow: boolean;
  vignette: boolean;
  filmGrain: boolean;
}

export interface ColorFilterOption {
  id: FilterId;
  name: string;
  swatchHex: string;
  cssFilter: string;
  category: 'Natural & Cerah' | 'Warm & Aesthetic' | 'Vintage & Mono';
  description?: string;
}

export interface PlacedSticker {
  uid: string;
  stickerId?: StickerId;
  imageUrl?: string;
  /** Normalized horizontal coordinate (0..1) inside the frame canvas. */
  x: number;
  /** Normalized vertical coordinate (0..1) inside the frame canvas. */
  y: number;
  /** Scale multiplier (default 1.0, range 0.5..2.5). */
  scale?: number;
  rotationDeg: number;
}

export const DEFAULT_PRO_EFFECTS: ProEffectSettings = {
  skinSmooth: false,
  bloomGlow: false,
  vignette: false,
  filmGrain: false,
};

export const STUDIO_LIGHTING_MODES: StudioLightingOption[] = [
  {
    id: 'warm-ring',
    name: 'Warm Ring Light',
    shortName: 'Warm Ring',
    description: 'Cahaya krem-persik lembut untuk tone kulit hangat ala studio Korea',
    ringColor: 'rgba(255, 221, 184, 0.92)',
    glowColor: 'rgba(245, 158, 11, 0.28)',
    tintOverlay: 'rgba(255, 232, 205, 0.08)',
  },
  {
    id: 'softbox',
    name: 'Softbox Daylight',
    shortName: 'Softbox 5600K',
    description: 'Putih bersih netral layaknya lampu softbox fotografer studio',
    ringColor: 'rgba(255, 255, 255, 0.95)',
    glowColor: 'rgba(224, 242, 254, 0.32)',
    tintOverlay: 'rgba(255, 255, 255, 0.06)',
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    shortName: 'Golden Hour',
    description: 'Pendar keemasan hangat ala sinar matahari sore',
    ringColor: 'rgba(253, 186, 116, 0.92)',
    glowColor: 'rgba(245, 158, 11, 0.36)',
    tintOverlay: 'rgba(251, 191, 36, 0.12)',
  },
  {
    id: 'sunset-glow',
    name: 'Sunset Pink Glow',
    shortName: 'Sunset Glow',
    description: 'Aksen pink-peach lembut untuk hasil foto editorial dreamy',
    ringColor: 'rgba(254, 205, 211, 0.92)',
    glowColor: 'rgba(242, 132, 130, 0.34)',
    tintOverlay: 'rgba(242, 132, 130, 0.1)',
  },
  {
    id: 'off',
    name: 'Lampu Mati',
    shortName: 'Off',
    description: 'Tanpa cahaya tambahan layar',
    ringColor: 'transparent',
    glowColor: 'transparent',
    tintOverlay: 'transparent',
  },
];

export const COLOR_FILTERS: ColorFilterOption[] = [
  {
    id: 'original',
    name: 'Original',
    swatchHex: '#FFFDF9',
    cssFilter: 'none',
    category: 'Natural & Cerah',
    description: 'Warna asli tanpa perubahan',
  },
  {
    id: 'vivid',
    name: 'Vivid',
    swatchHex: '#F59E0B',
    cssFilter: 'saturate(1.26) contrast(1.08) brightness(1.04)',
    category: 'Natural & Cerah',
    description: 'Cerah dan tajam ala kamera iPhone Vivid',
  },
  {
    id: 'natural-glow',
    name: 'Natural Glow',
    swatchHex: '#FFEEDE',
    cssFilter: 'brightness(1.09) contrast(0.97) saturate(1.06)',
    category: 'Natural & Cerah',
    description: 'Kulit tampak bersih cerah alami',
  },
  {
    id: 'warm-latte',
    name: 'Warm Latte',
    swatchHex: '#D97706',
    cssFilter: 'sepia(0.18) saturate(1.12) brightness(1.04) contrast(1.02)',
    category: 'Warm & Aesthetic',
    description: 'Hangat kecokelatan cozy kafe',
  },
  {
    id: 'seoul-soft',
    name: 'Seoul Soft',
    swatchHex: '#FFDAD8',
    cssFilter: 'brightness(1.07) contrast(0.94) saturate(0.96) hue-rotate(-4deg)',
    category: 'Warm & Aesthetic',
    description: 'Pastel lembut pinkish ala photobox Korea',
  },
  {
    id: 'golden-film',
    name: 'Golden Film',
    swatchHex: '#FCD34D',
    cssFilter: 'sepia(0.24) saturate(1.2) brightness(1.05) hue-rotate(-6deg)',
    category: 'Warm & Aesthetic',
    description: 'Tone keemasan hangat sore hari',
  },
  {
    id: 'retro-90s',
    name: 'Retro 90s',
    swatchHex: '#D3FBDA',
    cssFilter: 'sepia(0.28) contrast(1.1) brightness(0.98) saturate(1.15)',
    category: 'Vintage & Mono',
    description: 'Tone kamera film analog tahun 90an',
  },
  {
    id: 'dramatic-bw',
    name: 'Dramatic B&W',
    swatchHex: '#4A3B32',
    cssFilter: 'grayscale(1) contrast(1.24) brightness(1.02)',
    category: 'Vintage & Mono',
    description: 'Hitam putih kontras tinggi ala studio potret',
  },
  {
    id: 'soft-mono',
    name: 'Soft Mono',
    swatchHex: '#A8A29E',
    cssFilter: 'grayscale(1) contrast(0.96) brightness(1.08)',
    category: 'Vintage & Mono',
    description: 'Hitam putih lembut bernuansa editorial',
  },
];

export const FRAME_THEMES: FrameTheme[] = [
  {
    id: 'korea',
    name: 'Aesthetic Korea',
    category: 'Korea',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#FFEEDE',
    innerBgHex: '#FAF6F0',
    textColorHex: '#4A3B32',
    footerLabel: 'cheezu · seoul cafe',
    footerRight: '12.12.26',
    showOnLanding: true,
    allowUserCustom: true,
  },
  {
    id: 'retro',
    name: 'Retro',
    category: 'Retro',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#F59E0B',
    innerBgHex: '#FFFDF9',
    textColorHex: '#2A1700',
    footerLabel: 'cheezu · warm film',
    footerRight: '04 CUTS',
    showOnLanding: true,
    allowUserCustom: true,
  },
  {
    id: 'minimalis',
    name: 'Minimalis',
    category: 'Minimalis',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#FAF6F0',
    innerBgHex: '#FFFDF9',
    textColorHex: '#4A3B32',
    footerLabel: 'studio.cheezu.id',
    footerRight: 'oat edition',
    showOnLanding: true,
    allowUserCustom: true,
  },
  {
    id: 'birthday',
    name: 'Birthday',
    category: 'Birthday',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: true,
    price: 5000,
    badgeText: 'Rp5.000',
    frameBgHex: '#FFDDB8',
    innerBgHex: '#FFFDF9',
    textColorHex: '#2A1700',
    footerLabel: 'cheezu · happy day',
    footerRight: 'WISH',
    showOnLanding: false,
    allowUserCustom: false,
  },
  {
    id: 'event',
    name: 'Event',
    category: 'Event',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: true,
    price: 10000,
    badgeText: 'Rp10.000',
    frameBgHex: '#FFDAD8',
    innerBgHex: '#FAF6F0',
    textColorHex: '#410006',
    footerLabel: 'cheezu · event',
    footerRight: '2026',
    showOnLanding: false,
    allowUserCustom: false,
  },
  {
    id: 'wedding',
    name: 'Wedding',
    category: 'Wedding',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: true,
    price: 20000,
    badgeText: 'Rp20.000',
    frameBgHex: '#D3FBDA',
    innerBgHex: '#FFFDF9',
    textColorHex: '#00210E',
    footerLabel: 'cheezu · forever',
    footerRight: 'LOVE',
    showOnLanding: false,
    allowUserCustom: false,
  },
];

export const FRAME_PATTERNS: FramePatternOption[] = [
  { id: 'solid', name: 'Polos', description: 'Warna solid klasik Cheezu' },
  { id: 'polkadot', name: 'Polkadot', description: 'Bintik lucu ceria ala photobox' },
  { id: 'gingham', name: 'Gingham', description: 'Motif kotak piknik hangat' },
  { id: 'stripes', name: 'Garis', description: 'Garis miring retro estetik' },
  { id: 'paper-grain', name: 'Kertas', description: 'Tekstur kertas karton matte' },
  { id: 'stars', name: 'Sparkle', description: 'Bintang dan kilau imut' },
];

export function getFramePatternCss(bgHex: string, patternId: FramePatternId = 'solid'): ReactStyleBackground {
  switch (patternId) {
    case 'polkadot':
      return {
        backgroundColor: bgHex,
        backgroundImage:
          'radial-gradient(rgba(74, 59, 50, 0.14) 2px, transparent 2px), radial-gradient(rgba(255, 253, 249, 0.45) 2px, transparent 2px)',
        backgroundSize: '20px 20px',
        backgroundPosition: '0 0, 10px 10px',
      };
    case 'gingham':
      return {
        backgroundColor: bgHex,
        backgroundImage:
          'linear-gradient(90deg, rgba(255, 253, 249, 0.35) 50%, transparent 50%), linear-gradient(rgba(255, 253, 249, 0.35) 50%, transparent 50%)',
        backgroundSize: '22px 22px',
      };
    case 'stripes':
      return {
        backgroundColor: bgHex,
        backgroundImage:
          'repeating-linear-gradient(-45deg, rgba(255, 253, 249, 0.28), rgba(255, 253, 249, 0.28) 8px, transparent 8px, transparent 16px)',
      };
    case 'paper-grain':
      return {
        backgroundColor: bgHex,
        backgroundImage:
          'radial-gradient(rgba(74, 59, 50, 0.1) 1px, transparent 0), radial-gradient(rgba(74, 59, 50, 0.06) 1px, transparent 0)',
        backgroundSize: '12px 12px',
        backgroundPosition: '0 0, 6px 6px',
      };
    case 'stars':
      return {
        backgroundColor: bgHex,
        backgroundImage:
          'radial-gradient(rgba(245, 158, 11, 0.28) 2.2px, transparent 2.2px), radial-gradient(rgba(255, 253, 249, 0.65) 1.5px, transparent 1.5px)',
        backgroundSize: '24px 24px',
        backgroundPosition: '0 0, 12px 12px',
      };
    default:
      return { backgroundColor: bgHex };
  }
}

export interface ReactStyleBackground {
  backgroundColor: string;
  backgroundImage?: string;
  backgroundSize?: string;
  backgroundPosition?: string;
}

export const LAYOUT_OPTIONS: { id: LayoutType; label: string; slotCount: number }[] = [
  { id: '1x1-landscape', label: '1x1 Landscape', slotCount: 1 },
  { id: '1x1-portrait', label: '1x1 Portrait', slotCount: 1 },
  { id: 'strip-1x2', label: 'Strip 1x2', slotCount: 2 },
  { id: 'strip-1x3', label: 'Strip 1x3', slotCount: 3 },
  { id: 'strip-1x4', label: 'Strip 1x4', slotCount: 4 },
  { id: 'grid-2x2', label: 'Grid 2x2', slotCount: 4 },
  { id: 'horizontal', label: 'Horizontal', slotCount: 4 },
  { id: 'grid-2x3', label: 'Grid 2x3', slotCount: 6 },
];

export function frameSupportsLayout(
  frame: Pick<FrameTheme, 'overlayUrl' | 'layoutType'>,
  targetLayout: LayoutType
): boolean {
  if (!frame.overlayUrl || frame.layoutType === 'custom') return true;
  return (frame.layoutType ?? 'strip-1x4') === targetLayout;
}

export function getLayoutLabel(layout?: LayoutType): string {
  if (layout === 'custom') return 'Template Canva';
  return LAYOUT_OPTIONS.find((item) => item.id === layout)?.label ?? 'Strip 1x4';
}

export function getDefaultSlotsForLayout(layout: LayoutType): FrameSlotCoord[] {
  if (layout === '1x1-landscape') {
    return [{ x: 0.1, y: 0.1, width: 0.8, height: 0.76 }];
  }
  if (layout === '1x1-portrait') {
    return [{ x: 0.08, y: 0.07, width: 0.84, height: 0.78 }];
  }
  if (layout === 'strip-1x2') {
    return [
      { x: 0.08, y: 0.07, width: 0.84, height: 0.39 },
      { x: 0.08, y: 0.49, width: 0.84, height: 0.39 },
    ];
  }
  if (layout === 'strip-1x3') {
    return [
      { x: 0.08, y: 0.05, width: 0.84, height: 0.27 },
      { x: 0.08, y: 0.34, width: 0.84, height: 0.27 },
      { x: 0.08, y: 0.63, width: 0.84, height: 0.27 },
    ];
  }
  if (layout === 'horizontal') {
    return [
      { x: 0.03, y: 0.08, width: 0.22, height: 0.74 },
      { x: 0.27, y: 0.08, width: 0.22, height: 0.74 },
      { x: 0.51, y: 0.08, width: 0.22, height: 0.74 },
      { x: 0.75, y: 0.08, width: 0.22, height: 0.74 },
    ];
  }
  if (layout === 'grid-2x2') {
    return [
      { x: 0.05, y: 0.06, width: 0.43, height: 0.39 },
      { x: 0.52, y: 0.06, width: 0.43, height: 0.39 },
      { x: 0.05, y: 0.48, width: 0.43, height: 0.39 },
      { x: 0.52, y: 0.48, width: 0.43, height: 0.39 },
    ];
  }
  if (layout === 'grid-2x3') {
    return [
      { x: 0.05, y: 0.04, width: 0.43, height: 0.26 },
      { x: 0.52, y: 0.04, width: 0.43, height: 0.26 },
      { x: 0.05, y: 0.32, width: 0.43, height: 0.26 },
      { x: 0.52, y: 0.32, width: 0.43, height: 0.26 },
      { x: 0.05, y: 0.6, width: 0.43, height: 0.26 },
      { x: 0.52, y: 0.6, width: 0.43, height: 0.26 },
    ];
  }
  return [
    { x: 0.07, y: 0.04, width: 0.86, height: 0.21 },
    { x: 0.07, y: 0.265, width: 0.86, height: 0.21 },
    { x: 0.07, y: 0.49, width: 0.86, height: 0.21 },
    { x: 0.07, y: 0.715, width: 0.86, height: 0.21 },
  ];
}

export function formatCurrencyIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp${safe.toLocaleString('id-ID')}`;
}

export function formatRupiah(amount: number): string {
  if (amount <= 0) return 'FREE';
  return formatCurrencyIdr(amount);
}

/** Returns legible foreground text hex (#4A3B32 or #FFFDF9) for any custom frame color. */
export function getReadableTextColor(bgHex: string): string {
  const clean = bgHex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#4A3B32';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5 ? '#FFFDF9' : '#4A3B32';
}
