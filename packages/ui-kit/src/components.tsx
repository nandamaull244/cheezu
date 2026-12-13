import React from 'react';

export interface TrustBadgesProps {
  compact?: boolean;
}

/** Three pastel trust pills displayed on the landing and mobile PWA views. */
export function TrustBadges({ compact = false }: TrustBadgesProps) {
  const textToken = compact ? 'text-label-sm' : 'text-label-md';
  const iconSize = compact ? 'text-[14px]' : 'text-[15px]';

  return (
    <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown">
        <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">
          check_circle
        </span>
        <span className={`font-label ${textToken}`}>Tanpa instal</span>
      </span>
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown">
        <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">
          sell
        </span>
        <span className={`font-label ${textToken}`}>Gratis</span>
      </span>
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown">
        <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">
          qr_code_2
        </span>
        <span className={`font-label ${textToken}`}>Bayar via QRIS</span>
      </span>
    </div>
  );
}

/** Studio status pill without decorative ungrounded indicator dot. */
export function StudioStatusBadge({
  variant = 'cheddar',
  label = 'Studio Online',
  showLiveDot = false,
}: {
  variant?: 'cheddar' | 'strawberry' | 'matcha';
  label?: string;
  showLiveDot?: boolean;
}) {
  const colorClasses =
    variant === 'strawberry'
      ? 'bg-strawberry-pink text-on-tertiary'
      : variant === 'matcha'
        ? 'bg-matcha-green text-on-secondary'
        : 'bg-cheddar-yellow text-on-primary';

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 border-caramel-brown ${colorClasses}`}
    >
      {showLiveDot && (
        <span className="w-2 h-2 rounded-full bg-butter-white border border-caramel-brown" aria-hidden="true" />
      )}
      <span className="font-label text-label-sm">{label}</span>
    </span>
  );
}
