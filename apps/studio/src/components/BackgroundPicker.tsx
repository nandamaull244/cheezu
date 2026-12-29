'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { fetchCmsBackgrounds, type BackgroundOption } from '@/lib/api';
import { BUILT_IN_BACKGROUNDS } from '@/lib/background';

/** Built-in dummy backgrounds first, then the ones admin uploaded in the CMS. */
export function useBackgroundOptions(): BackgroundOption[] {
  const [cms, setCms] = useState<BackgroundOption[]>([]);
  useEffect(() => {
    void fetchCmsBackgrounds().then(setCms);
  }, []);
  return useMemo(() => [...BUILT_IN_BACKGROUNDS, ...cms], [cms]);
}

export function BackgroundPicker({
  options,
  value,
  onChange,
  busy,
  progressLabel,
}: {
  options: BackgroundOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  busy: boolean;
  progressLabel?: string | null;
}) {
  const base =
    'cheezu-press shrink-0 w-16 rounded-lg border-2 overflow-hidden flex flex-col items-center disabled:opacity-60';
  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-title text-title-sm text-caramel-brown">Background</span>
        {busy && (
          <span
            role="status"
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-container border border-caramel-brown font-label text-[11px] text-on-primary-container"
          >
            <span className="material-symbols-outlined text-[13px] animate-spin" aria-hidden="true">
              progress_activity
            </span>
            <span>{progressLabel || 'Memotong foto...'}</span>
          </span>
        )}
      </div>
      <div className="flex gap-gutter-sm overflow-x-auto pb-1">
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => onChange(null)}
          className={`${base} h-[76px] justify-center bg-warm-cream ${
            value === null ? 'border-cheddar-yellow ring-2 ring-cheddar-yellow' : 'border-caramel-brown'
          }`}
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            block
          </span>
          <span className="font-label text-[11px]">Asli</span>
        </button>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            disabled={busy}
            aria-pressed={value === opt.id}
            onClick={() => onChange(opt.id)}
            className={`${base} bg-butter-white ${
              value === opt.id ? 'border-cheddar-yellow ring-2 ring-cheddar-yellow' : 'border-caramel-brown'
            }`}
          >
            <img src={opt.imageUrl} alt="" className="w-full h-16 object-cover" />
            <span className="font-label text-[11px] leading-tight py-0.5 px-1 truncate w-full text-center">
              {opt.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
