import type { BackgroundOption } from '@/lib/api';

/** Ukuran optimal file background yang diunggah admin lewat CMS. */
export const BACKGROUND_OPTIMAL = {
  width: 1600,
  height: 1600,
  label: '1600 × 1600 px (rasio 1:1)',
  maxMb: 2,
} as const;

/** Background dummy bawaan; admin bisa menambah lainnya lewat CMS. */
export const BUILT_IN_BACKGROUNDS: BackgroundOption[] = [
  { id: 'builtin-studio-pastel', name: 'Studio Pastel', imageUrl: '/backgrounds/dummy-studio-pastel.svg' },
  { id: 'builtin-taman', name: 'Taman', imageUrl: '/backgrounds/dummy-taman.svg' },
  { id: 'builtin-kafe', name: 'Kafe Cozy', imageUrl: '/backgrounds/dummy-kafe.svg' },
  { id: 'builtin-pantai', name: 'Pantai Senja', imageUrl: '/backgrounds/dummy-pantai.svg' },
];

const MEDIAPIPE_BASE = '/vendor/mediapipe';

interface PersonMask {
  width: number;
  height: number;
  getAsFloat32Array: () => Float32Array;
}
interface Segmenter {
  segment: (img: HTMLImageElement) => { confidenceMasks?: PersonMask[]; close: () => void };
}

let segmenterPromise: Promise<Segmenter> | null = null;

function getSegmenter(): Promise<Segmenter> {
  segmenterPromise ??= (async () => {
    const bundleUrl = `${MEDIAPIPE_BASE}/vision_bundle.mjs`;
    const mod = await import(/* webpackIgnore: true */ bundleUrl);
    const fileset = await mod.FilesetResolver.forVisionTasks(`${MEDIAPIPE_BASE}/wasm`);
    return (await mod.ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${MEDIAPIPE_BASE}/selfie_segmenter.tflite` },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    })) as Segmenter;
  })().catch((err) => {
    segmenterPromise = null; // allow retry after a transient load failure
    throw err;
  });
  return segmenterPromise;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat gambar: ${src.slice(0, 60)}`));
    img.src = src;
  });
}

function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, w: number, h: number) {
  const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width;
  const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

const cutoutCache = new Map<string, Promise<HTMLCanvasElement>>();

/** Person on transparent canvas, same pixel size as the source photo. Cached per source. */
export function cutoutPerson(src: string): Promise<HTMLCanvasElement> {
  let cached = cutoutCache.get(src);
  if (!cached) {
    cached = doCutout(src);
    cached.catch(() => cutoutCache.delete(src));
    if (cutoutCache.size >= 24) cutoutCache.delete(cutoutCache.keys().next().value as string);
    cutoutCache.set(src, cached);
  }
  return cached;
}

async function doCutout(src: string): Promise<HTMLCanvasElement> {
  const [img, segmenter] = await Promise.all([loadImage(src), getSegmenter()]);
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const result = segmenter.segment(img);
  const mask = result.confidenceMasks?.[result.confidenceMasks.length > 1 ? 1 : 0];
  if (!mask) {
    result.close();
    throw new Error('Segmentasi tidak menghasilkan mask');
  }
  const values = mask.getAsFloat32Array();
  const mw = mask.width;
  const mh = mask.height;
  result.close();

  // Selfie subjects sit near the centre; if the border is "more person" than the centre the mask is inverted.
  const avg = (x0: number, x1: number, y0: number, y1: number) => {
    let sum = 0;
    let n = 0;
    for (let y = Math.floor(y0 * mh); y < y1 * mh; y += 4) {
      for (let x = Math.floor(x0 * mw); x < x1 * mw; x += 4) {
        sum += values[y * mw + x];
        n++;
      }
    }
    return n ? sum / n : 0;
  };
  const invert = avg(0, 1, 0, 0.08) + avg(0, 0.08, 0, 1) > avg(0.35, 0.65, 0.4, 0.8) * 2;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw;
  maskCanvas.height = mh;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) throw new Error('Canvas 2D tidak tersedia');
  const maskData = maskCtx.createImageData(mw, mh);
  for (let i = 0; i < values.length; i++) {
    const p = invert ? 1 - values[i] : values[i];
    const a = Math.min(1, Math.max(0, (p - 0.3) / 0.4)); // soft threshold
    maskData.data[i * 4 + 3] = Math.round(a * 255);
  }
  maskCtx.putImageData(maskData, 0, 0);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  ctx.drawImage(img, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.filter = 'blur(1.5px)'; // feather the edge; ignored by browsers without ctx.filter
  ctx.drawImage(maskCanvas, 0, 0, w, h);
  return out;
}

/** Single photo: person cut out and placed over the background (cover-fit), same size as the photo. */
export async function applyBackground(photoSrc: string, bgSrc: string): Promise<string> {
  const [person, bg] = await Promise.all([cutoutPerson(photoSrc), loadImage(bgSrc)]);
  const out = document.createElement('canvas');
  out.width = person.width;
  out.height = person.height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  drawCover(ctx, bg, out.width, out.height);
  ctx.drawImage(person, 0, 0);
  return out.toDataURL('image/jpeg', 0.9);
}

/**
 * Two people side by side in one frame (LDR). With a background both are cut out and stand on the same
 * scene; without one the two photos are simply cropped into each half.
 */
export async function composePair(
  leftSrc: string,
  rightSrc: string,
  bgSrc: string | null,
  aspect: number
): Promise<string> {
  const h = 900;
  const w = Math.round(h * aspect);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');

  if (!bgSrc) {
    const [l, r] = await Promise.all([loadImage(leftSrc), loadImage(rightSrc)]);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w / 2, h);
    ctx.clip();
    drawCover(ctx, l, w, h);
    ctx.restore();
    ctx.save();
    ctx.translate(w / 2, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w / 2, h);
    ctx.clip();
    drawCover(ctx, r, w, h);
    ctx.restore();
    return out.toDataURL('image/jpeg', 0.9);
  }

  const [left, right, bg] = await Promise.all([
    cutoutPerson(leftSrc),
    cutoutPerson(rightSrc),
    loadImage(bgSrc),
  ]);
  drawCover(ctx, bg, w, h);
  // Each person gets ~58% of the width (slight overlap reads as "standing together"), feet on the bottom edge.
  [
    { person: left, cx: 0.3 },
    { person: right, cx: 0.7 },
  ].forEach(({ person, cx }) => {
    const scale = Math.min((w * 0.58) / person.width, h / person.height);
    const dw = person.width * scale;
    const dh = person.height * scale;
    ctx.drawImage(person, w * cx - dw / 2, h - dh, dw, dh);
  });
  return out.toDataURL('image/jpeg', 0.9);
}
