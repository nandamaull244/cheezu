'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { formatCurrencyIdr } from '@cheezu/image-engine';
import { QrisGraphic } from '@cheezu/ui-kit';
import {
  buildBookingWhatsappUrl,
  confirmDemoBookingDp,
  createBookingDpQris,
  createEventBooking,
  DEFAULT_PRICING_CONFIG,
  fetchEventBooking,
  fetchPricingConfig,
  type BookingStatus,
  type EventBookingItem,
  type PricingConfigData,
} from '@/lib/api';

const EVENT_TYPES = ['Wedding', 'Wisuda', 'Ulang Tahun', 'Event Kampus / Kantor', 'Lainnya'];

function statusBadgeLabel(status: BookingStatus): { text: string; className: string } {
  switch (status) {
    case 'DP_LUNAS':
      return { text: 'DP Lunas', className: 'bg-matcha-green text-on-secondary' };
    case 'DIKONFIRMASI':
      return { text: 'Jadwal Dikonfirmasi', className: 'bg-cheddar-yellow text-on-primary' };
    case 'SELESAI':
      return { text: 'Acara Selesai', className: 'bg-secondary-container text-caramel-brown' };
    case 'DIBATALKAN':
      return { text: 'Dibatalkan', className: 'bg-error-container text-on-error-container' };
    default:
      return { text: 'Menunggu Konfirmasi', className: 'bg-warm-cream text-caramel-brown' };
  }
}

function BookingPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const packageParam = searchParams.get('package') ?? '';
  const codeParam = searchParams.get('code') ?? '';

  const [pricing, setPricing] = useState<PricingConfigData>(DEFAULT_PRICING_CONFIG);
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [eventType, setEventType] = useState('Wedding');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('10:00');
  const [eventLocation, setEventLocation] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [booking, setBooking] = useState<EventBookingItem | null>(null);
  const [adminWhatsapp, setAdminWhatsapp] = useState('6281234567890');

  const [qrisLoading, setQrisLoading] = useState(false);
  const [confirmingDemo, setConfirmingDemo] = useState(false);

  useEffect(() => {
    void fetchPricingConfig().then((cfg) => {
      setPricing(cfg);
      if (cfg.adminWhatsapp) setAdminWhatsapp(cfg.adminWhatsapp);
      setSelectedPackageId((prev) => {
        if (packageParam && cfg.eventPackages.some((p) => p.id === packageParam)) {
          return packageParam;
        }
        if (prev && cfg.eventPackages.some((p) => p.id === prev)) return prev;
        return (
          cfg.eventPackages.find((p) => p.highlighted)?.id ??
          cfg.eventPackages[0]?.id ??
          'kiosk-basic'
        );
      });
    });
  }, [packageParam]);

  useEffect(() => {
    if (!codeParam) return;
    void fetchEventBooking(codeParam)
      .then((res) => {
        setBooking(res.booking);
        setAdminWhatsapp(res.adminWhatsapp);
      })
      .catch(() => {
        // Ignore unknown code in URL and keep form ready
      });
  }, [codeParam]);

  // Poll DP settlement cleanly while booking DP QRIS is PENDING
  useEffect(() => {
    if (!booking || booking.dpStatus !== 'PENDING') return;
    const timer = window.setInterval(() => {
      void fetchEventBooking(booking.code)
        .then((res) => {
          setBooking(res.booking);
        })
        .catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [booking]);

  const dpPercent = pricing.bookingDpPercent ?? 50;
  const activePackage =
    pricing.eventPackages.find((p) => p.id === selectedPackageId) ?? pricing.eventPackages[0];
  const estimatedDp = activePackage
    ? Math.max(10000, Math.round((activePackage.price * dpPercent) / 100))
    : 0;

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePackage) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await createEventBooking({
        packageId: activePackage.id,
        customerName,
        customerWhatsapp,
        eventType,
        eventDate,
        eventTime,
        eventLocation,
        notes,
      });
      setBooking(res.booking);
      setAdminWhatsapp(res.adminWhatsapp);
      router.replace(`/booking?code=${encodeURIComponent(res.booking.code)}`, { scroll: false });
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal mengajukan booking acara.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateDpQris = async () => {
    if (!booking) return;
    setErrorMsg(null);
    setQrisLoading(true);
    try {
      const res = await createBookingDpQris(booking.code);
      setBooking(res.booking);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal membuat kode QRIS DP.');
    } finally {
      setQrisLoading(false);
    }
  };

  const handleDemoConfirmDp = async () => {
    if (!booking) return;
    setErrorMsg(null);
    setConfirmingDemo(true);
    try {
      const updated = await confirmDemoBookingDp(booking.code);
      setBooking(updated);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Simulasi verifikasi DP gagal.');
    } finally {
      setConfirmingDemo(false);
    }
  };

  const handleResetBooking = () => {
    setBooking(null);
    setErrorMsg(null);
    router.replace('/booking', { scroll: false });
  };

  const minDateToday = new Date().toISOString().slice(0, 10);

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      <header className="w-full bg-warm-cream border-b-2 border-outline-variant/60 sticky top-0 z-30">
        <div className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <Link
              href="/"
              className="cheezu-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-surface-container font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Beranda</span>
            </Link>
            <span className="font-display text-title-lg sm:text-headline-md text-caramel-brown">
              Booking Acara Cheezu
            </span>
          </div>

          <Link
            href="/select"
            className="cheezu-press hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              photo_camera
            </span>
            <span>Simulasi Studio Reguler</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <section className="flex flex-col gap-1">
          <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
            Khusus Sewa Kiosk, Wedding &amp; Event
          </span>
          <h1 className="font-display text-headline-lg text-caramel-brown">
            Reservasi Jadwal &amp; Konfirmasi Hybrid
          </h1>
          <p className="font-body text-body-md text-on-surface-variant max-w-2xl">
            Terpisah dari sesi foto reguler. Isi data acaramu untuk mendapatkan kode booking, lalu lanjutkan konfirmasi jadwal lewat WhatsApp Admin atau langsung bayar DP {dpPercent}% via QRIS.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left 5 cols: Package Selection */}
          <aside className="lg:col-span-5 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-caramel-brown">
              1. Pilih Paket Acara
            </h2>
            <div className="flex flex-col gap-gutter-sm">
              {pricing.eventPackages.map((pkg) => {
                const isSelected = booking
                  ? booking.packageId === pkg.id
                  : activePackage?.id === pkg.id;
                const points = pkg.points && pkg.points.length > 0 ? pkg.points : [pkg.description];
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={Boolean(booking)}
                    onClick={() => setSelectedPackageId(pkg.id)}
                    className={`cheezu-press text-left rounded-2xl border-2 border-caramel-brown p-gutter-md flex flex-col gap-2 ${
                      isSelected
                        ? 'bg-primary-container shadow-[0_5px_0_#4A3B32]'
                        : 'bg-butter-white hover:bg-surface-container'
                    } disabled:opacity-90`}
                  >
                    <div className="flex items-start gap-3">
                      {pkg.imageUrl && (
                        <img
                          src={pkg.imageUrl}
                          alt={pkg.name}
                          width={96}
                          height={64}
                          className="w-24 h-16 shrink-0 rounded-lg object-cover border border-caramel-brown bg-warm-cream"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-title text-title-md text-caramel-brown">
                            {pkg.name}
                          </span>
                          {isSelected && (
                            <span className="px-2 py-0.5 rounded-full bg-cheddar-yellow border border-caramel-brown font-label text-[11px]">
                              Dipilih
                            </span>
                          )}
                        </div>
                        <p className="font-display text-title-lg text-caramel-brown tabular-nums">
                          {formatCurrencyIdr(pkg.price)}
                        </p>
                      </div>
                    </div>

                    <ul className="flex flex-col gap-1 border-t border-caramel-brown/20 pt-2">
                      {points.map((pt, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-1.5 font-body text-body-sm text-caramel-brown"
                        >
                          <span
                            className="material-symbols-outlined text-[15px] text-matcha-green shrink-0 mt-0.5"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right 7 cols: Form OR Hybrid Confirmation (WA + Optional DP QRIS) */}
          <section className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md">
            {errorMsg && (
              <div
                role="alert"
                className="px-4 py-2.5 rounded-xl bg-error-container border-2 border-caramel-brown font-body text-body-sm text-on-error-container"
              >
                {errorMsg}
              </div>
            )}

            {!booking ? (
              <form onSubmit={handleSubmitBooking} className="flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/60">
                  <div>
                    <h2 className="font-headline text-headline-sm text-caramel-brown">
                      2. Detail Jadwal &amp; Lokasi Acara
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Paket aktif: <strong>{activePackage?.name}</strong> (Estimasi DP {dpPercent}%:{' '}
                      <strong className="tabular-nums">{formatCurrencyIdr(estimatedDp)}</strong>)
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Nama Pemesan / PIC *</span>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Nanda & Nadia"
                      className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">No. WhatsApp Aktif *</span>
                    <input
                      type="tel"
                      required
                      value={customerWhatsapp}
                      onChange={(e) => setCustomerWhatsapp(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Jenis Acara *</span>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                    >
                      {EVENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Tanggal Acara *</span>
                    <input
                      type="date"
                      required
                      min={minDateToday}
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Jam Mulai Booth *</span>
                    <input
                      type="time"
                      required
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md tabular-nums"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Lokasi / Alamat Venue *</span>
                  <input
                    type="text"
                    required
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    placeholder="Contoh: Gedung Sabuga Bandung / Hotel Aston Ruang Anggrek"
                    className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">
                    Catatan Tema Frame / Tambahan (Opsional)
                  </span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tulis konsep warna frame, tulisan tanggal di strip, atau kebutuhan tambahan."
                    className="px-3.5 py-2 rounded-xl bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Data booking masuk otomatis ke Admin Cheezu sebelum konfirmasi WA/DP.
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cheezu-press min-h-[46px] px-6 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan Booking...' : 'Ajukan Booking & Lanjut'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-start justify-between gap-gutter-sm pb-3 border-b-2 border-outline-variant/60">
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant">
                      KODE BOOKING ACARA
                    </span>
                    <h2 className="font-display text-headline-md text-caramel-brown tabular-nums">
                      {booking.code}
                    </h2>
                  </div>
                  <span
                    className={`px-3.5 py-1 rounded-full border-2 border-caramel-brown font-label text-label-sm ${
                      statusBadgeLabel(booking.status).className
                    }`}
                  >
                    {statusBadgeLabel(booking.status).text}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md font-body text-body-sm">
                  <div>
                    <span className="font-label text-[11px] text-on-surface-variant block">
                      Paket &amp; Total Harga
                    </span>
                    <strong className="font-title text-title-sm tabular-nums">
                      {booking.packageName} ({formatCurrencyIdr(booking.packagePrice)})
                    </strong>
                  </div>
                  <div>
                    <span className="font-label text-[11px] text-on-surface-variant block">
                      Jadwal Acara
                    </span>
                    <strong>
                      {booking.eventDate} · {booking.eventTime} ({booking.eventType})
                    </strong>
                  </div>
                  <div>
                    <span className="font-label text-[11px] text-on-surface-variant block">
                      Pemesan &amp; WA
                    </span>
                    <strong className="tabular-nums">
                      {booking.customerName} ({booking.customerWhatsapp})
                    </strong>
                  </div>
                  <div>
                    <span className="font-label text-[11px] text-on-surface-variant block">
                      Lokasi Venue
                    </span>
                    <strong>{booking.eventLocation}</strong>
                  </div>
                </div>

                {/* Hybrid Action Cards: Path A (WA Admin) + Path B (QRIS DP) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="bg-secondary-container border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="self-start px-2.5 py-0.5 rounded-full bg-butter-white border border-caramel-brown font-label text-[11px]">
                        Langkah Disarankan
                      </span>
                      <h3 className="font-title text-title-md text-caramel-brown">
                        Cek Slot &amp; Deal via WhatsApp
                      </h3>
                      <p className="font-body text-body-sm text-on-secondary-container">
                        Pesan sudah terisi otomatis dengan kode booking, tanggal, dan lokasi acaramu.
                      </p>
                    </div>
                    <a
                      href={buildBookingWhatsappUrl(adminWhatsapp, booking)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cheezu-press w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        chat
                      </span>
                      <span>Hubungi Admin (WA)</span>
                    </a>
                  </div>

                  <div className="bg-primary-container/50 border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="self-start px-2.5 py-0.5 rounded-full bg-butter-white border border-caramel-brown font-label text-[11px] tabular-nums">
                        DP {dpPercent}%: {formatCurrencyIdr(booking.dpAmount)}
                      </span>
                      <h3 className="font-title text-title-md text-caramel-brown">
                        {booking.dpStatus === 'SETTLEMENT'
                          ? 'DP QRIS Sudah Lunas'
                          : 'Kunci Jadwal via QRIS DP'}
                      </h3>
                      <p className="font-body text-body-sm text-caramel-brown/90">
                        {booking.dpStatus === 'SETTLEMENT'
                          ? `Pembayaran DP (${booking.dpOrderId ?? ''}) telah terverifikasi.`
                          : 'Jika slot tanggal sudah cocok, langsung bayar DP QRIS tanpa menunggu invoice manual.'}
                      </p>
                    </div>

                    {booking.dpStatus !== 'SETTLEMENT' && !booking.dpOrderId && (
                      <button
                        type="button"
                        disabled={qrisLoading}
                        onClick={handleGenerateDpQris}
                        className="cheezu-press w-full px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
                      >
                        {qrisLoading
                          ? 'Menyiapkan QRIS...'
                          : `Buat QRIS DP (${formatCurrencyIdr(booking.dpAmount)})`}
                      </button>
                    )}

                    {booking.dpStatus === 'SETTLEMENT' && (
                      <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown font-label text-label-md">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          verified
                        </span>
                        <span>DP Terverifikasi</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Inline DP QRIS Box when generated and pending */}
                {booking.dpOrderId && booking.dpStatus === 'PENDING' && (
                  <div className="bg-warm-cream border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col sm:flex-row items-center gap-gutter-md">
                    <div className="w-36 h-36 shrink-0 rounded-xl bg-butter-white border-2 border-caramel-brown p-2 flex items-center justify-center">
                      {booking.dpQrisImageUrl ? (
                        <img
                          src={booking.dpQrisImageUrl}
                          alt="Kode QRIS DP Booking Cheezu"
                          width={128}
                          height={128}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <QrisGraphic />
                      )}
                    </div>
                    <div className="flex-1 flex flex-col gap-2">
                      <p className="font-title text-title-sm text-caramel-brown tabular-nums">
                        Order QRIS DP: {booking.dpOrderId} · {formatCurrencyIdr(booking.dpAmount)}
                      </p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {booking.dpMode === 'midtrans'
                          ? 'Pindai QRIS dengan GoPay, OVO, Dana, ShopeePay, atau m-Banking. Status terupdate otomatis setelah bayar.'
                          : 'Mode sandbox/demo aktif. Setelah selesai uji pindai, klik konfirmasi DP atau lanjutkan chat WhatsApp Admin.'}
                      </p>
                      {booking.dpMode === 'demo' && (
                        <button
                          type="button"
                          disabled={confirmingDemo}
                          onClick={handleDemoConfirmDp}
                          className="cheezu-press self-start px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-sm disabled:opacity-60"
                        >
                          {confirmingDemo ? 'Memverifikasi DP...' : 'Konfirmasi DP Simulasi (Demo)'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
                  <button
                    type="button"
                    onClick={handleResetBooking}
                    className="cheezu-press px-4 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm"
                  >
                    Ajukan Booking Baru
                  </button>
                  <Link
                    href="/select"
                    className="font-label text-label-sm text-caramel-brown underline"
                  >
                    Coba Simulasi Frame Studio
                  </Link>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-warm-cream flex items-center justify-center font-label text-label-lg text-caramel-brown">
          Memuat halaman booking Cheezu...
        </div>
      }
    >
      <BookingPageInner />
    </Suspense>
  );
}
