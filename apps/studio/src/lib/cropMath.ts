export interface CropGeometry {
  drawW: number;
  drawH: number;
  dx: number;
  dy: number;
  panX: number;
  panY: number;
  maxPanX: number;
  maxPanY: number;
}

export function clampCropValue(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes cover-fit draw dimensions and clamped pan offsets so the cropped photo
 * always fills the entire target aspect box with zero blank edges.
 */
export function computeCropGeometry(params: {
  imgWidth: number;
  imgHeight: number;
  frameWidth: number;
  frameHeight: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): CropGeometry {
  const { imgWidth, imgHeight, frameWidth, frameHeight, zoom, offsetX, offsetY } = params;
  const safeZoom = clampCropValue(zoom, 1, 3);
  const baseScale = Math.max(frameWidth / Math.max(1, imgWidth), frameHeight / Math.max(1, imgHeight));
  const scale = baseScale * safeZoom;
  const drawW = imgWidth * scale;
  const drawH = imgHeight * scale;
  const maxPanX = Math.max(0, (drawW - frameWidth) / 2);
  const maxPanY = Math.max(0, (drawH - frameHeight) / 2);
  const panX = clampCropValue(offsetX, -maxPanX, maxPanX);
  const panY = clampCropValue(offsetY, -maxPanY, maxPanY);

  return {
    drawW,
    drawH,
    dx: (frameWidth - drawW) / 2 + panX,
    dy: (frameHeight - drawH) / 2 + panY,
    panX,
    panY,
    maxPanX,
    maxPanY,
  };
}
