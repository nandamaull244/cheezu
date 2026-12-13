'use client';

import React from 'react';

export function RupiahInput({
  value,
  onChange,
  ariaLabel,
  compact = false,
}: {
  value: number;
  onChange: (nextValue: number) => void;
  ariaLabel?: string;
  compact?: boolean;
}) {
  const safeValue = Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
  const formatted = safeValue.toLocaleString('id-ID');

  return (
    <div
      className={`flex items-center rounded-lg border-caramel-brown overflow-hidden focus-within:border-cheddar-yellow ${
        compact ? 'bg-warm-cream border' : 'bg-warm-cream border-2'
      }`}
    >
      <span
        className={`font-label text-on-surface-variant border-r border-caramel-brown/40 select-none ${
          compact ? 'px-2 py-1 text-[11px] bg-surface-container' : 'px-3 py-2 text-label-sm bg-surface-container'
        }`}
      >
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={formatted}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          onChange(digits ? Number(digits) : 0);
        }}
        className={`w-full min-w-0 bg-transparent font-body tabular-nums ${
          compact ? 'px-2 py-1 text-body-sm' : 'px-3 py-2 text-body-md'
        }`}
      />
    </div>
  );
}
