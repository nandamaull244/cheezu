'use client';

import React, { useEffect, useRef, useState } from 'react';

interface ColorWheelPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { h: 36, s: 80, l: 75 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
}

const WHEEL_SIZE = 156;

export function ColorWheelPicker({ value, onChange }: ColorWheelPickerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialHsl = hexToHsl(value);
  const [hue, setHue] = useState(initialHsl.h);
  const [sat, setSat] = useState(initialHsl.s);
  const [lightness, setLightness] = useState(clamp(initialHsl.l, 18, 96));
  const [dragging, setDragging] = useState(false);

  // Sync external hex changes (e.g. swatch click / reset)
  useEffect(() => {
    const parsed = hexToHsl(value);
    setHue(parsed.h);
    setSat(parsed.s);
    setLightness(clamp(parsed.l, 18, 96));
  }, [value]);

  // Draw HSL color wheel for current lightness
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const r = WHEEL_SIZE / 2;
    const img = ctx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const data = img.data;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - r;
        const dy = y - r;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const offset = (y * WHEEL_SIZE + x) * 4;
        if (dist > r) {
          data[offset + 3] = 0;
          continue;
        }
        const sVal = clamp((dist / r) * 100, 0, 100);
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (angle < 0) angle += 360;

        // Convert HSL to RGB inline for crisp pixel rendering
        const sN = sVal / 100;
        const lN = lightness / 100;
        const c = (1 - Math.abs(2 * lN - 1)) * sN;
        const xCol = c * (1 - Math.abs(((angle / 60) % 2) - 1));
        const m = lN - c / 2;
        let rr = 0;
        let gg = 0;
        let bb = 0;
        if (angle < 60) {
          rr = c;
          gg = xCol;
        } else if (angle < 120) {
          rr = xCol;
          gg = c;
        } else if (angle < 180) {
          gg = c;
          bb = xCol;
        } else if (angle < 240) {
          gg = xCol;
          bb = c;
        } else if (angle < 300) {
          rr = xCol;
          bb = c;
        } else {
          rr = c;
          bb = xCol;
        }
        data[offset] = Math.round((rr + m) * 255);
        data[offset + 1] = Math.round((gg + m) * 255);
        data[offset + 2] = Math.round((bb + m) * 255);
        data[offset + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
  }, [lightness]);

  const pickAtPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = clientX - rect.left - cx;
    const dy = clientY - rect.top - cy;
    const radius = rect.width / 2;
    const dist = Math.min(radius, Math.sqrt(dx * dx + dy * dy));
    const nextSat = Math.round((dist / radius) * 100);
    let nextHue = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    if (nextHue < 0) nextHue += 360;

    setHue(nextHue);
    setSat(nextSat);
    onChange(hslToHex(nextHue, nextSat, lightness));
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (ev: PointerEvent) => pickAtPointer(ev.clientX, ev.clientY);
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  // Indicator marker position on the wheel
  const rad = (hue * Math.PI) / 180;
  const distPx = (sat / 100) * (WHEEL_SIZE / 2 - 4);
  const markerX = WHEEL_SIZE / 2 + Math.cos(rad) * distPx;
  const markerY = WHEEL_SIZE / 2 + Math.sin(rad) * distPx;

  return (
    <div className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-3 flex flex-col sm:flex-row items-center gap-4">
      <div className="relative shrink-0 touch-none" style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}>
        <canvas
          ref={canvasRef}
          width={WHEEL_SIZE}
          height={WHEEL_SIZE}
          onPointerDown={(e) => {
            e.preventDefault();
            setDragging(true);
            pickAtPointer(e.clientX, e.clientY);
          }}
          className="w-full h-full rounded-full border-2 border-caramel-brown cursor-crosshair shadow-inner"
        />
        <span
          className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-caramel-brown shadow"
          style={{
            left: markerX,
            top: markerY,
            backgroundColor: value,
          }}
        />
      </div>

      <div className="flex-1 w-full flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-full border-2 border-caramel-brown shrink-0"
              style={{ backgroundColor: value }}
            />
            <span className="font-label text-label-md uppercase tracking-wide">{value}</span>
          </div>

          <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-butter-white border border-caramel-brown font-label text-label-sm hover:bg-primary-container">
            <span className="material-symbols-outlined text-[15px]">colorize</span>
            <span>Pipet</span>
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#FFEEDE'}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
              className="sr-only"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 font-label text-label-sm">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span>Kecerahan Warna (Lightness)</span>
            <span>{lightness}%</span>
          </div>
          <input
            type="range"
            min={18}
            max={96}
            value={lightness}
            onChange={(e) => {
              const nextL = Number(e.target.value);
              setLightness(nextL);
              onChange(hslToHex(hue, sat, nextL));
            }}
          />
        </label>

        <p className="font-body text-[12px] text-on-surface-variant">
          Geser titik di roda warna untuk memilih rona &amp; kepekatan warna apa saja.
        </p>
      </div>
    </div>
  );
}
