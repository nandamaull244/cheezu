'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatCurrencyIdr } from '@cheezu/image-engine';
import {
  DEFAULT_PRICING_CONFIG,
  deleteAdminBooking,
  fetchAdminBookings,
  fetchPricingConfig,
  updateAdminBooking,
  updatePricingConfig,
  type BookingStatus,
  type EventBookingItem,
  type EventPackageItem,
  type PricingConfigData,
} from '@/lib/api';
import { RupiahInput } from '@/components/admin/RupiahInput';

const BOOKING_STATUS_OPTIONS: { value: BookingStatus; label: string }[] = [
  { value: 'BARU', label: 'Baru Masuk' },
  { value: 'DIKONFIRMASI', label: 'Jadwal Dikonfirmasi' },
  { value: 'DP_LUNAS', label: 'DP Lunas' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' },
];

interface AdminPackagesPanelProps {
  notify: (msg: string) => void;
  onMutated: () => void;
}

export function AdminPackagesPanel({ notify, onMutated }: AdminPackagesPanelProps) {
  const [pricing, setPricing] = useState<PricingConfigData>(DEFAULT_PRICING_CONFIG);
  const [bookings, setBookings] = useState<EventBookingItem[]>([]);
  const [bookingFilter, setBookingFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cfg, bookingList] = await Promise.all([
        fetchPricingConfig(),
        fetchAdminBookings(),
      ]);
      setPricing(cfg);
      setBookings(bookingList);
    } catch {
      notify('Gagal memuat daftar paket dan booking event.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const patchPkg = (id: string, patch: Partial<EventPackageItem>) => {
    setPricing((prev) => ({
      ...prev,
      eventPackages: prev.eventPackages.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addPackage = () => {
    const newId = `paket-${Date.now().toString(36)}`;
    setPricing((prev) => ({
      ...prev,
      eventPackages: [
        ...prev.eventPackages,
        {
          id: newId,
          name: 'Paket Event Baru',
          price: 1500000,
          description: 'Ringkasan paket singkat untuk pengunjung landing page.',
          imageUrl: null,
          points: ['Crew operator booth 1 orang', 'Cetak instan Polaroid & softfile 15 hari'],
          highlighted: false,
        },
      ],
    }));
  };

  const removePackage = (id: string) => {
    if (pricing.eventPackages.length <= 1) {
      notify('Minimal sisakan 1 paket event aktif.');
      return;
    }
    setPricing((prev) => ({
      ...prev,
      eventPackages: prev.eventPackages.filter((item) => item.id !== id),
    }));
  };

  const handlePhotoUpload = (id: string, file: File | undefined) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      notify('Ukuran foto paket maksimal 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) patchPkg(id, { imageDataUrl: dataUrl, imageUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const updatePoint = (id: string, index: number, value: string) => {
    const target = pricing.eventPackages.find((p) => p.id === id);
    const nextPoints = [...(target?.points ?? [])];
    nextPoints[index] = value;
    patchPkg(id, { points: nextPoints });
  };

  const addPoint = (id: string) => {
    const target = pricing.eventPackages.find((p) => p.id === id);
    patchPkg(id, { points: [...(target?.points ?? []), 'Rincian layanan tambahan'] });
  };

  const removePoint = (id: string, index: number) => {
    const target = pricing.eventPackages.find((p) => p.id === id);
    patchPkg(id, { points: (target?.points ?? []).filter((_, i) => i !== index) });
  };

  const savePackages = async () => {
    setSaving(true);
    try {
      const latest = await fetchPricingConfig();
      const updated = await updatePricingConfig({
        ...latest,
        adminWhatsapp: pricing.adminWhatsapp,
        bookingDpPercent: pricing.bookingDpPercent,
        eventPackages: pricing.eventPackages,
      });
      setPricing(updated);
      notify('Paket, WhatsApp booking, & DP % disimpan.');
      onMutated();
    } catch {
      notify('Gagal menyimpan paket event.');
    } finally {
      setSaving(false);
    }
  };

  const handleBookingStatusChange = async (code: string, status: BookingStatus) => {
    try {
      const updated = await updateAdminBooking(code, { status });
      setBookings((prev) => prev.map((b) => (b.code === code ? updated : b)));
      notify(`Status booking ${code} diubah ke ${status}.`);
    } catch {
      notify('Gagal mengubah status booking.');
    }
  };

  const handleBookingDelete = async (code: string) => {
    try {
      await deleteAdminBooking(code);
      setBookings((prev) => prev.filter((b) => b.code !== code));
      notify(`Booking ${code} dihapus.`);
    } catch {
      notify('Gagal menghapus booking.');
    }
  };

  const filteredBookings = bookings.filter((b) =>
    bookingFilter === 'ALL' ? true : b.status === bookingFilter
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="bg-surface-container border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm">Paket Sewa Kiosk, Wedding &amp; Event</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Kelola foto showcase, harga Rupiah, dan rincian poin yang tampil otomatis di Landing Page.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addPackage}
              className="cheezu-press px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-md"
            >
              + Tambah Paket
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={savePackages}
              className="cheezu-press px-4 py-2 rounded-full bg-cheddar-yellow border-2 border-caramel-brown font-label text-label-md disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Semua Paket'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Nomor WhatsApp Admin (Booking Hybrid)</span>
            <input
              type="tel"
              value={pricing.adminWhatsapp ?? '6281234567890'}
              onChange={(e) => setPricing((p) => ({ ...p, adminWhatsapp: e.target.value }))}
              placeholder="62812xxxxxxxx"
              className="px-3 py-1.5 rounded-lg bg-surface-container border border-caramel-brown font-body text-body-sm tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Persentase DP QRIS Booking (%)</span>
            <input
              type="number"
              min={10}
              max={100}
              step={5}
              value={pricing.bookingDpPercent ?? 50}
              onChange={(e) =>
                setPricing((p) => ({ ...p, bookingDpPercent: Number(e.target.value) || 50 }))
              }
              className="px-3 py-1.5 rounded-lg bg-surface-container border border-caramel-brown font-body text-body-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
          {pricing.eventPackages.map((pkg) => {
            const previewSrc = pkg.imageDataUrl ?? pkg.imageUrl ?? null;
            const points = pkg.points ?? [];
            return (
              <div
                key={pkg.id}
                className="bg-butter-white border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <label className="font-label text-label-sm block mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => patchPkg(pkg.id, { name: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface-container border-2 border-caramel-brown font-title text-title-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removePackage(pkg.id)}
                    className="cheezu-press mt-6 px-3 py-1.5 rounded-full bg-error-container border border-caramel-brown font-label text-label-sm text-on-error-container"
                  >
                    Hapus
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-sm">Foto Paket (Landing Page)</span>
                    <div className="relative rounded-xl border-2 border-dashed border-caramel-brown bg-surface-container overflow-hidden aspect-[3/2] flex items-center justify-center">
                      {previewSrc ? (
                        <img
                          src={previewSrc}
                          alt={pkg.name}
                          width={480}
                          height={320}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-body text-body-sm text-on-surface-variant px-3 text-center">
                          Belum ada foto paket
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <label className="cheezu-press cursor-pointer px-3 py-1.5 rounded-full bg-warm-cream border border-caramel-brown font-label text-label-sm">
                        {previewSrc ? 'Ganti Foto' : 'Unggah Foto'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handlePhotoUpload(pkg.id, e.target.files?.[0])}
                          className="sr-only"
                        />
                      </label>
                      {previewSrc && (
                        <button
                          type="button"
                          onClick={() => patchPkg(pkg.id, { imageDataUrl: undefined, imageUrl: null })}
                          className="cheezu-press px-3 py-1.5 rounded-full bg-butter-white border border-caramel-brown font-label text-label-sm"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <RupiahInput
                      compact
                      ariaLabel={`Harga ${pkg.name}`}
                      value={pkg.price}
                      onChange={(nextPrice) => patchPkg(pkg.id, { price: nextPrice })}
                    />
                    <span className="font-body text-[11px] text-on-surface-variant tabular-nums">
                      Tampil di web: {formatCurrencyIdr(pkg.price)}
                    </span>
                    <label className="flex items-center gap-2 font-body text-body-sm cursor-pointer mt-1">
                      <input
                        type="checkbox"
                        checked={Boolean(pkg.highlighted)}
                        onChange={(e) => patchPkg(pkg.id, { highlighted: e.target.checked })}
                      />
                      Tandai Paket Unggulan
                    </label>
                    <label className="font-label text-label-sm mt-1">Ringkasan Singkat</label>
                    <input
                      type="text"
                      value={pkg.description}
                      onChange={(e) => patchPkg(pkg.id, { description: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface-container border border-caramel-brown font-body text-body-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-caramel-brown/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm">Rincian Poin Layanan ({points.length})</span>
                    <button
                      type="button"
                      onClick={() => addPoint(pkg.id)}
                      className="cheezu-press px-3 py-1 rounded-full bg-tertiary-container border border-caramel-brown font-label text-[11px]"
                    >
                      + Tambah Poin
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {points.map((pt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="font-label text-label-sm w-5 text-center tabular-nums">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={pt}
                          onChange={(e) => updatePoint(pkg.id, idx, e.target.value)}
                          placeholder="Tulis rincian fasilitas paket..."
                          className="flex-1 px-2.5 py-1 rounded-lg bg-surface-container border border-caramel-brown font-body text-body-sm"
                        />
                        <button
                          type="button"
                          onClick={() => removePoint(pkg.id, idx)}
                          aria-label={`Hapus poin ${idx + 1}`}
                          className="cheezu-press px-2.5 py-1 rounded-lg bg-error-container border border-caramel-brown font-label text-label-sm text-on-error-container"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {points.length === 0 && (
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Belum ada rincian poin. Klik &ldquo;+ Tambah Poin&rdquo; untuk menampilkan daftar fasilitas.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Incoming Hybrid Bookings Section */}
      <section className="bg-surface-container border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm">
              Daftar Booking Event Masuk ({filteredBookings.length})
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Pesanan dari halaman khusus /booking beserta status chat WhatsApp &amp; DP QRIS.
            </p>
          </div>
          <select
            aria-label="Filter status booking"
            value={bookingFilter}
            onChange={(e) => setBookingFilter(e.target.value as 'ALL' | BookingStatus)}
            className="px-3 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm"
          >
            <option value="ALL">Semua Status ({bookings.length})</option>
            {BOOKING_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {filteredBookings.length === 0 ? (
          <div className="bg-butter-white border-2 border-dashed border-caramel-brown/60 rounded-xl p-gutter-md text-center font-body text-body-sm text-on-surface-variant">
            Belum ada booking acara masuk pada filter ini.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredBookings.map((item) => (
              <div
                key={item.code}
                className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-title-sm text-caramel-brown tabular-nums">
                      {item.code}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-warm-cream border border-caramel-brown font-label text-[11px]">
                      {item.packageName} · {formatCurrencyIdr(item.packagePrice)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] tabular-nums ${
                        item.dpStatus === 'SETTLEMENT'
                          ? 'bg-matcha-green text-on-secondary'
                          : item.dpStatus === 'PENDING'
                            ? 'bg-cheddar-yellow text-on-primary'
                            : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {item.dpStatus === 'SETTLEMENT'
                        ? `DP Lunas (${formatCurrencyIdr(item.dpAmount)})`
                        : item.dpStatus === 'PENDING'
                          ? `DP Menunggu (${formatCurrencyIdr(item.dpAmount)})`
                          : `Belum DP (${formatCurrencyIdr(item.dpAmount)})`}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-caramel-brown">
                    <strong>{item.customerName}</strong> ({item.customerWhatsapp}) ·{' '}
                    {item.eventType} tanggal <strong>{item.eventDate}</strong> pukul{' '}
                    <strong>{item.eventTime}</strong>
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Lokasi: {item.eventLocation}
                    {item.notes ? ` · Catatan: ${item.notes}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={`https://wa.me/${item.customerWhatsapp}?text=${encodeURIComponent(
                      `Halo ${item.customerName}, kami dari Admin Cheezu mengonfirmasi booking ${item.code} (${item.packageName}) tanggal ${item.eventDate}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cheezu-press px-3 py-1.5 rounded-full bg-matcha-green text-on-secondary border border-caramel-brown font-label text-label-sm"
                  >
                    Chat WA Klien
                  </a>
                  <select
                    aria-label={`Ubah status ${item.code}`}
                    value={item.status}
                    onChange={(e) =>
                      void handleBookingStatusChange(item.code, e.target.value as BookingStatus)
                    }
                    className="px-3 py-1.5 rounded-full bg-warm-cream border border-caramel-brown font-label text-label-sm"
                  >
                    {BOOKING_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleBookingDelete(item.code)}
                    className="cheezu-press px-3 py-1.5 rounded-full bg-error-container border border-caramel-brown font-label text-label-sm text-on-error-container"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
