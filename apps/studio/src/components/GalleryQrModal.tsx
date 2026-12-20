'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function GalleryQrModal({ url, onClose }: { url: string | null; onClose: () => void }) {
  const [qrSrc, setQrSrc] = useState<string | null>(null);

  useEffect(() => {
    setQrSrc(null);
    if (!url) return;
    let cancelled = false;
    QRCode.toDataURL(url, { width: 480, margin: 1, color: { dark: '#4A3B32', light: '#FFFDF9' } })
      .then((src) => !cancelled && setQrSrc(src))
      .catch(() => {});
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [url, onClose]);

  if (!url) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-qr-title"
      onClick={onClose}
      className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cheezu-modal-panel w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col items-center text-center gap-gutter-md"
      >
        <h2 id="gallery-qr-title" className="font-headline text-headline-md text-caramel-brown">
          Scan untuk Buka Galeri
        </h2>
        <div className="w-56 h-56 rounded-xl bg-butter-white border-2 border-caramel-brown p-2 flex items-center justify-center">
          {qrSrc && <img src={qrSrc} alt="QR code galeri foto sesi" className="w-full h-full" />}
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          Arahkan kamera HP ke kode ini. Galeri foto aktif 15 hari tanpa daftar akun.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="cheezu-press w-full min-h-[44px] px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}
