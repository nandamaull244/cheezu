'use client';

import React, { useEffect } from 'react';
import { QrisGraphic } from '@cheezu/ui-kit';
import type { QrisTransactionResponse } from '@/lib/api';

export function QrisModal({
  tx,
  title,
  titleId,
  midtransHint,
  demoHint,
  loading,
  confirmLabel,
  loadingLabel = 'Memverifikasi...',
  qrSizeClass = 'w-40 h-40',
  onClose,
  onConfirm,
}: {
  tx: QrisTransactionResponse | null;
  title: string;
  titleId: string;
  midtransHint: string;
  demoHint: string;
  loading: boolean;
  confirmLabel: string;
  loadingLabel?: string;
  qrSizeClass?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!tx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tx, onClose]);

  if (!tx) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
      className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cheezu-modal-panel w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col items-center text-center gap-gutter-md"
      >
        <h2 id={titleId} className="font-headline text-headline-md text-caramel-brown">
          {title}
        </h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Order ID: <span className="font-label text-caramel-brown">{tx.orderId}</span>
        </p>
        <div
          className={`${qrSizeClass} rounded-xl bg-butter-white border-2 border-caramel-brown p-2 flex items-center justify-center`}
        >
          {tx.qrisImageUrl ? (
            <img
              src={tx.qrisImageUrl}
              alt="Kode QRIS Midtrans"
              className="w-full h-full object-contain"
            />
          ) : (
            <QrisGraphic />
          )}
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          {tx.mode === 'midtrans' ? midtransHint : demoHint}
        </p>
        <div className="w-full flex gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="cheezu-press flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-md"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="cheezu-press flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
          >
            {loading ? loadingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
