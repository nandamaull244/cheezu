import type { StickerId } from '@cheezu/ui-kit';
import {
  COLOR_FILTERS,
  DEFAULT_PRO_EFFECTS,
  getDefaultSlotsForLayout,
  getReadableTextColor,
  type FilterId,
  type FramePatternId,
  type FrameSlotCoord,
  type FrameTheme,
  type LayoutType,
  type PlacedSticker,
  type ProEffectSettings,
} from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  radius: number,
  cssFilter: string,
  drawBorder: boolean,
  rotationDeg = 0
) {
  ctx.save();
  if (rotationDeg !== 0) {
    const cx = dx + dw / 2;
    const cy = dy + dh / 2;
    ctx.translate(cx, cy);
    ctx.rotate((rotationDeg * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  drawRoundedRect(ctx, dx, dy, dw, dh, radius);
  ctx.clip();
  ctx.filter = cssFilter || 'none';

  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();

  if (drawBorder) {
    ctx.save();
    if (rotationDeg !== 0) {
      const cx = dx + dw / 2;
      const cy = dy + dh / 2;
      ctx.translate(cx, cy);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }
    drawRoundedRect(ctx, dx, dy, dw, dh, radius);
    ctx.strokeStyle = '#4A3B32';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
}

function stickerSvgMarkup(id: StickerId): string {
  switch (id) {
    case 'cheese':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><path d="M6 25L18 7L31 21L28 28H8L6 25Z" fill="#F59E0B" stroke="#4A3B32" stroke-width="2" stroke-linejoin="round"/><circle cx="15" cy="20" r="1.5" fill="#4A3B32"/><circle cx="21" cy="20" r="1.5" fill="#4A3B32"/><path d="M16.5 23C17.5 24 18.5 24 19.5 23" stroke="#4A3B32" stroke-width="1.6" stroke-linecap="round"/><circle cx="24" cy="16" r="1.8" fill="#FFDDB8"/></svg>`;
    case 'daisy':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><circle cx="18" cy="9" r="4" fill="#FFFDF9" stroke="#4A3B32" stroke-width="1.8"/><circle cx="26.5" cy="15" r="4" fill="#FFFDF9" stroke="#4A3B32" stroke-width="1.8"/><circle cx="23.5" cy="24.5" r="4" fill="#FFFDF9" stroke="#4A3B32" stroke-width="1.8"/><circle cx="12.5" cy="24.5" r="4" fill="#FFFDF9" stroke="#4A3B32" stroke-width="1.8"/><circle cx="9.5" cy="15" r="4" fill="#FFFDF9" stroke="#4A3B32" stroke-width="1.8"/><circle cx="18" cy="18" r="4.5" fill="#F59E0B" stroke="#4A3B32" stroke-width="1.8"/></svg>`;
    case 'sparkle':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><path d="M18 5L21 15L31 18L21 21L18 31L15 21L5 18L15 15L18 5Z" fill="#F59E0B" stroke="#4A3B32" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case 'heart':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><path d="M18 28.5C18 28.5 7 21.5 7 14C7 10.6 9.6 8 13 8C15.1 8 17 9.1 18 10.8C19 9.1 20.9 8 23 8C26.4 8 29 10.6 29 14C29 21.5 18 28.5 18 28.5Z" fill="#F28482" stroke="#4A3B32" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case 'cat-ears':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><path d="M7 24L10 10L16 16H20L26 10L29 24C29 27 24 29 18 29C12 29 7 27 7 24Z" fill="#FFFDF9" stroke="#4A3B32" stroke-width="2" stroke-linejoin="round"/><circle cx="14.5" cy="21.5" r="1.5" fill="#4A3B32"/><circle cx="21.5" cy="21.5" r="1.5" fill="#4A3B32"/></svg>`;
    case 'ribbon':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><path d="M18 18C14 12 7 11 7 16C7 21 14 20 18 18ZM18 18C22 12 29 11 29 16C29 21 22 20 18 18Z" fill="#F28482" stroke="#4A3B32" stroke-width="2" stroke-linejoin="round"/><circle cx="18" cy="18" r="3" fill="#FFFDF9" stroke="#4A3B32" stroke-width="2"/></svg>`;
    case 'matcha':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><path d="M11 14H25L23 29H13L11 14Z" fill="#84A98C" stroke="#4A3B32" stroke-width="2" stroke-linejoin="round"/><path d="M18 6V14" stroke="#4A3B32" stroke-width="2" stroke-linecap="round"/><rect x="10" y="12" width="16" height="3" rx="1.5" fill="#FFFDF9" stroke="#4A3B32" stroke-width="2"/></svg>`;
    case 'star':
      return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 36 36" fill="none"><circle cx="18" cy="18" r="11" fill="#FFDDB8" stroke="#4A3B32" stroke-width="2"/><circle cx="14.5" cy="16" r="1.5" fill="#4A3B32"/><circle cx="21.5" cy="16" r="1.5" fill="#4A3B32"/><path d="M14.5 21C16 23 20 23 21.5 21" stroke="#4A3B32" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
}

async function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  sticker: PlacedSticker,
  canvasWidth: number,
  canvasHeight: number
) {
  const scale = sticker.scale ?? 1;
  const size = Math.min(canvasWidth, canvasHeight) * 0.14 * scale;
  const cx = sticker.x * canvasWidth;
  const cy = sticker.y * canvasHeight;

  if (sticker.imageUrl) {
    const img = await loadImage(sticker.imageUrl);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((sticker.rotationDeg * Math.PI) / 180);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (!sticker.stickerId) return;
  const svg = stickerSvgMarkup(sticker.stickerId);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((sticker.rotationDeg * Math.PI) / 180);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  } finally {
    URL.revokeObjectURL(url);
  }
}

function applyProPostEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effects: ProEffectSettings
) {
  if (effects.bloomGlow) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255, 240, 224, 0.16)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (effects.vignette) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.28,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(34, 22, 16, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (effects.filmGrain) {
    ctx.save();
    ctx.fillStyle = 'rgba(74, 59, 50, 0.06)';
    const step = 6;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if ((x * 31 + y * 17) % 11 === 0) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.restore();
  }
}

function drawFramePatternOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  patternId: FramePatternId = 'solid'
) {
  if (patternId === 'solid') return;
  ctx.save();
  drawRoundedRect(ctx, 2, 2, w - 4, h - 4, 28);
  ctx.clip();

  if (patternId === 'polkadot') {
    for (let y = 0; y < h; y += 26) {
      for (let x = 0; x < w; x += 26) {
        const offsetX = (Math.floor(y / 26) % 2) * 13;
        ctx.fillStyle = 'rgba(255, 253, 249, 0.45)';
        ctx.beginPath();
        ctx.arc(x + offsetX, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(74, 59, 50, 0.12)';
        ctx.beginPath();
        ctx.arc(x + offsetX + 12, y + 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (patternId === 'gingham') {
    ctx.fillStyle = 'rgba(255, 253, 249, 0.34)';
    const step = 36;
    for (let x = 0; x < w; x += step * 2) {
      ctx.fillRect(x, 0, step, h);
    }
    for (let y = 0; y < h; y += step * 2) {
      ctx.fillRect(0, y, w, step);
    }
  } else if (patternId === 'stripes') {
    ctx.strokeStyle = 'rgba(255, 253, 249, 0.32)';
    ctx.lineWidth = 10;
    for (let i = -h; i < w + h; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
  } else if (patternId === 'paper-grain') {
    ctx.fillStyle = 'rgba(74, 59, 50, 0.08)';
    for (let y = 0; y < h; y += 8) {
      for (let x = 0; x < w; x += 8) {
        if ((x * 19 + y * 29) % 7 === 0) {
          ctx.fillRect(x, y, 2.5, 2.5);
        }
      }
    }
  } else if (patternId === 'stars') {
    for (let y = 16; y < h; y += 44) {
      for (let x = 16; x < w; x += 44) {
        const sx = x + ((y / 44) % 2) * 20;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
        ctx.beginPath();
        ctx.arc(sx, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 253, 249, 0.75)';
        ctx.beginPath();
        ctx.arc(sx + 16, y + 18, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

export interface ComposePhotoOptions {
  photos: string[];
  layout: LayoutType;
  theme: FrameTheme;
  filterId: FilterId;
  stickers: PlacedSticker[];
  showWatermark: boolean;
  proEffects?: ProEffectSettings;
  customBgHex?: string;
  customPattern?: FramePatternId;
  customFooterText?: string;
}

/**
 * Composes captured/uploaded photos into either a custom Canva PNG overlay
 * (using normalized slot coordinates) or Cheezu's procedural frame layout,
 * applies smartphone filters + pro photographer effects + freeform stickers,
 * and returns a high-resolution PNG data URL.
 */
export async function composePhotoStrip({
  photos,
  layout,
  theme,
  filterId,
  stickers,
  showWatermark,
  proEffects = DEFAULT_PRO_EFFECTS,
  customBgHex,
  customPattern = 'solid',
  customFooterText,
}: ComposePhotoOptions): Promise<string> {
  const filterDef = COLOR_FILTERS.find((f) => f.id === filterId) ?? COLOR_FILTERS[0];
  const combinedCssFilter = [
    filterDef.cssFilter !== 'none' ? filterDef.cssFilter : '',
    proEffects.skinSmooth ? 'brightness(1.04) contrast(0.95) saturate(1.02)' : '',
  ]
    .filter(Boolean)
    .join(' ') || 'none';

  const fallbackCount =
    layout === 'strip-1x2' ? 2 : layout === 'strip-1x3' ? 3 : layout === 'grid-2x3' ? 6 : 4;
  const slotCount = theme.overlayUrl ? (theme.slotCount ?? fallbackCount) : fallbackCount;
  const loaded = await Promise.all(photos.slice(0, slotCount).map(loadImage));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // === MODE A: Canva Transparent PNG Overlay + Slot Coordinates ===
  if (theme.overlayUrl) {
    const overlayImg = await loadImage(theme.overlayUrl);
    canvas.width = theme.canvasWidth || overlayImg.naturalWidth || 600;
    canvas.height = theme.canvasHeight || overlayImg.naturalHeight || 1800;

    // Backing behind transparent holes
    ctx.fillStyle = customBgHex ?? theme.innerBgHex ?? '#FFFDF9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const slotCoords =
      theme.slots && theme.slots.length > 0
        ? theme.slots
        : getDefaultSlotsForLayout(theme.layoutType ?? layout);

    for (let i = 0; i < slotCoords.length; i++) {
      const img = loaded[i % loaded.length];
      const slot = slotCoords[i];
      if (!img || !slot) continue;
      drawCoverImage(
        ctx,
        img,
        slot.x * canvas.width,
        slot.y * canvas.height,
        slot.width * canvas.width,
        slot.height * canvas.height,
        8,
        combinedCssFilter,
        false,
        slot.rotationDeg ?? 0
      );
    }

    // Draw Canva PNG overlay directly on top of photos
    ctx.drawImage(overlayImg, 0, 0, canvas.width, canvas.height);

    applyProPostEffects(ctx, canvas.width, canvas.height, proEffects);

    for (const sticker of stickers) {
      await drawStickerOnCanvas(ctx, sticker, canvas.width, canvas.height);
    }

    if (showWatermark) {
      ctx.save();
      ctx.fillStyle = 'rgba(74, 59, 50, 0.72)';
      ctx.font = '700 18px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText('cheezu · studio.cheezu.id', canvas.width - 20, canvas.height - 16);
      ctx.restore();
    }

    return canvas.toDataURL('image/png');
  }

  // === MODE B: Procedural Cheezu Tactile Frame ===
  const pad = 28;
  const gap = 18;
  const footerHeight = 64;

  let slotW = 480;
  let slotH = 360;
  let cols = 1;
  let rows = slotCount;

  if (layout === 'horizontal') {
    slotW = 360;
    slotH = 440;
    cols = 4;
    rows = 1;
  } else if (layout === 'grid-2x2') {
    slotW = 440;
    slotH = 330;
    cols = 2;
    rows = 2;
  } else if (layout === 'grid-2x3') {
    slotW = 420;
    slotH = 315;
    cols = 2;
    rows = 3;
  } else if (layout === 'strip-1x2') {
    slotW = 500;
    slotH = 375;
    cols = 1;
    rows = 2;
  } else if (layout === 'strip-1x3') {
    slotW = 480;
    slotH = 380;
    cols = 1;
    rows = 3;
  }

  canvas.width = pad * 2 + cols * slotW + (cols - 1) * gap;
  canvas.height = pad * 2 + rows * slotH + (rows - 1) * gap + footerHeight;

  const activeBg = customBgHex ?? theme.frameBgHex;

  // Frame outer card
  drawRoundedRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, 28);
  ctx.fillStyle = activeBg;
  ctx.fill();
  drawFramePatternOverlay(ctx, canvas.width, canvas.height, customPattern);
  drawRoundedRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, 28);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#4A3B32';
  ctx.stroke();

  // Inner backing
  const innerX = 16;
  const innerY = 16;
  const innerW = canvas.width - 32;
  const innerH = canvas.height - footerHeight - 16;
  drawRoundedRect(ctx, innerX, innerY, innerW, innerH, 18);
  ctx.fillStyle = theme.innerBgHex;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#4A3B32';
  ctx.stroke();

  for (let i = 0; i < slotCount; i++) {
    const img = loaded[i];
    if (!img) continue;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (slotW + gap);
    const y = pad + row * (slotH + gap);
    drawCoverImage(ctx, img, x, y, slotW, slotH, 12, combinedCssFilter, true);
  }

  applyProPostEffects(ctx, canvas.width, canvas.height, proEffects);

  for (const sticker of stickers) {
    await drawStickerOnCanvas(ctx, sticker, canvas.width, canvas.height);
  }

  const footerY = canvas.height - 26;
  ctx.fillStyle = customBgHex ? getReadableTextColor(activeBg) : theme.textColorHex;
  ctx.font = '700 24px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    customFooterText?.trim() || (showWatermark ? 'cheezu' : theme.footerLabel),
    pad,
    footerY
  );

  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    showWatermark ? 'studio.cheezu.id' : theme.footerRight,
    canvas.width - pad,
    footerY
  );
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

/**
 * Wraps the composed strip into a 1080x1920 (9:16) Instagram Stories ready image
 * with warm cream editorial framing.
 */
export async function exportInstagramStory(composedDataUrl: string): Promise<string> {
  const img = await loadImage(composedDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.fillStyle = '#FAF6F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#4A3B32';
  ctx.font = '700 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('cheezu · studio online', 540, 120);

  const maxW = 900;
  const maxH = 1520;
  const scale = Math.min(maxW / img.width, maxH / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (canvas.width - drawW) / 2;
  const dy = (canvas.height - drawH) / 2 + 20;

  drawRoundedRect(ctx, dx, dy + 12, drawW, drawH, 28);
  ctx.fillStyle = '#E6D8C5';
  ctx.fill();

  ctx.drawImage(img, dx, dy, drawW, drawH);

  ctx.fillStyle = '#8C7A6B';
  ctx.font = '600 26px sans-serif';
  ctx.fillText('Say Cheezu, Jepret, dan Hidupkan Momenmu!', 540, 1830);

  return canvas.toDataURL('image/png');
}

/**
 * Combines left and right LDR participant captures into one side-by-side keepsake card.
 */
export async function composeLdrCombined(
  leftPhotoUrl: string,
  rightPhotoUrl: string,
  leftLabel: string,
  rightLabel: string
): Promise<string> {
  const [leftImg, rightImg] = await Promise.all([loadImage(leftPhotoUrl), loadImage(rightPhotoUrl)]);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 820;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.fillStyle = '#FAF6F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawRoundedRect(ctx, 24, 24, canvas.width - 48, canvas.height - 48, 32);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#4A3B32';
  ctx.stroke();

  drawCoverImage(ctx, leftImg, 64, 68, 510, 610, 18, 'none', true);
  drawCoverImage(ctx, rightImg, 626, 68, 510, 610, 18, 'none', true);

  drawRoundedRect(ctx, 558, 344, 84, 48, 24);
  ctx.fillStyle = '#F28482';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4A3B32';
  ctx.stroke();
  ctx.fillStyle = '#410006';
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('<3', 600, 369);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#4A3B32';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText(`cheezu · ${leftLabel} & ${rightLabel}`, 64, 738);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8C7A6B';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('LDR Room · studio.cheezu.id', 1136, 738);

  return canvas.toDataURL('image/png');
}

/**
 * Scans a Canva-exported transparent PNG for rectangular transparent holes (alpha < 40)
 * and returns normalized 0..1 slot coordinates sorted top-to-bottom, left-to-right.
 */
export async function detectTransparentSlotsFromPng(
  dataUrl: string
): Promise<{ width: number; height: number; slots: FrameSlotCoord[] }> {
  const img = await loadImage(dataUrl);
  const naturalWidth = img.naturalWidth || 600;
  const naturalHeight = img.naturalHeight || 1800;

  const maxSampleW = 240;
  const scale = Math.min(1, maxSampleW / naturalWidth);
  const w = Math.max(24, Math.round(naturalWidth * scale));
  const h = Math.max(24, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: naturalWidth, height: naturalHeight, slots: [] };

  ctx.drawImage(img, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;

  const isHole = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (pixels[i * 4 + 3] < 40) {
      isHole[i] = 1;
    }
  }

  const visited = new Uint8Array(w * h);
  const boxes: FrameSlotCoord[] = [];
  const minArea = w * h * 0.015; // Ignore tiny stray transparent specks (< 1.5% of image)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (!isHole[start] || visited[start]) continue;

      const queue: number[] = [start];
      visited[start] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;

      while (queue.length > 0) {
        const idx = queue.pop()!;
        const cx = idx % w;
        const cy = Math.floor(idx / w);
        area++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          cx > 0 ? idx - 1 : -1,
          cx < w - 1 ? idx + 1 : -1,
          cy > 0 ? idx - w : -1,
          cy < h - 1 ? idx + w : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && isHole[n] && !visited[n]) {
            visited[n] = 1;
            queue.push(n);
          }
        }
      }

      if (area >= minArea) {
        boxes.push({
          x: Number((minX / w).toFixed(4)),
          y: Number((minY / h).toFixed(4)),
          width: Number(((maxX - minX + 1) / w).toFixed(4)),
          height: Number(((maxY - minY + 1) / h).toFixed(4)),
          rotationDeg: 0,
        });
      }
    }
  }

  boxes.sort((a, b) => (Math.abs(a.y - b.y) > 0.06 ? a.y - b.y : a.x - b.x));
  return { width: naturalWidth, height: naturalHeight, slots: boxes.slice(0, 8) };
}
