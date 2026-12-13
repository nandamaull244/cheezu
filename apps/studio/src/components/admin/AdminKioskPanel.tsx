'use client';

import React from 'react';

const ROADMAP_MODULES = [
  {
    phase: 'Tahap 2 (Bulan 3-6)',
    title: 'Pilot Kiosk Fisik & Printer Polaroid',
    desc: 'Registrasi unit KioskMachine (mis. KIOSK-CJR-KAFE-01), counter sisa kertas Polaroid Hi-Print (peringatan < 20 lembar), antrean PrintJob, dan QR klaim galeri 15 hari.',
  },
  {
    phase: 'Tahap 2-3',
    title: 'AR Live Photo (MindAR WebAR)',
    desc: 'Manajemen target pelacakan ArTarget (.mind + video 5-15 detik) serta tarif add-on AR yang sudah bisa diatur sekarang lewat menu Payments.',
  },
  {
    phase: 'Tahap 3-4',
    title: 'Fleet Monitoring & Portal Wedding/Event',
    desc: 'Heartbeat status mesin real-time via WebSocket, saklar mode billing Komersial (PAY_PER_USE) ke Event Sewa (EVENT_SPONSORED), dan unduh album ZIP mempelai.',
  },
];

export function AdminKioskPanel({
  onOpenPricing,
}: {
  onOpenPricing: () => void;
}) {
  return (
    <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-3 py-0.5 rounded-full bg-primary-container border border-caramel-brown font-label text-label-sm mb-2">
            Menyusul · Tahap 2-4
          </span>
          <h2 className="font-headline text-headline-md text-caramel-brown">
            Kelola Kiosk Fisik, Print Job &amp; AR Live Photo
          </h2>
          <p className="font-body text-body-md text-on-surface-variant mt-1 max-w-2xl">
            Modul perangkat keras kiosk belum dihubungkan pada Tahap 1 (Studio Online MVP). Pengaturan harga paket sewa Kiosk, AR Photo, dan cetak tambahan sudah aktif dan dapat diubah lebih dulu di menu Payments.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPricing}
          className="cheezu-press px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-sm"
        >
          Atur Tarif Kiosk &amp; Event
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        {ROADMAP_MODULES.map((item) => (
          <div
            key={item.title}
            className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-1.5"
          >
            <span className="font-label text-label-sm text-on-surface-variant">{item.phase}</span>
            <h3 className="font-title text-title-md text-caramel-brown">{item.title}</h3>
            <p className="font-body text-body-sm text-on-surface-variant">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
