'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  HeroMascotRow,
  QrisGraphic,
  StickerSvg,
  StudioStatusBadge,
  TrustBadges,
} from '@cheezu/ui-kit';
import { FramePreviewCard } from '@/components/FramePreviewCard';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import { formatCurrencyIdr } from '@cheezu/image-engine';
import {
  confirmDemoPromoPayment,
  createPromoQrisCharge,
  DEFAULT_LANDING_CONFIG,
  DEFAULT_PRICING_CONFIG,
  DEFAULT_TESTIMONIALS,
  fetchCmsStickers,
  fetchLandingConfig,
  fetchPricingConfig,
  fetchTestimonials,
  type CmsStickerAsset,
  type LandingConfigData,
  type PricingConfigData,
  type PromoQrisOrderResponse,
  type TestimonialCategory,
  type TestimonialItem,
} from '@/lib/api';

const TESTIMONIAL_FILTERS: { id: 'ALL' | TestimonialCategory; label: string }[] = [
  { id: 'ALL', label: 'Semua Momen' },
  { id: 'STUDIO', label: 'Studio Online' },
  { id: 'KIOSK', label: 'Kiosk Booth' },
  { id: 'WEDDING', label: 'Wedding & Event' },
  { id: 'LDR', label: 'LDR Room' },
];

const STUDIO_CAPABILITIES = [
  {
    num: '01',
    title: 'Pilih Ukuran & Pattern Bingkai',
    desc: 'Dari 2, 3, 4, hingga 6 potong foto, template Canva PNG kurasi, plus roda warna dan motif bingkai.',
  },
  {
    num: '02',
    title: 'Pencahayaan Ring Light & 9 Filter HP',
    desc: 'Atur cahaya layar Warm Ring, Softbox, atau Golden Hour langsung di studio browser beserta filter kamera.',
  },
  {
    num: '03',
    title: 'Foto Bareng Jarak Jauh via LDR Room',
    desc: 'Bagikan kode ruangan privat agar dua teman berbeda kota bisa berpose dan tersimpan dalam satu strip.',
  },
  {
    num: '04',
    title: 'Tempel Stiker & Ekspor Story 9:16',
    desc: 'Seret, putar, dan ubah ukuran stiker di atas bingkai, lalu unduh resolusi penuh atau format Instagram Stories.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { setFrameById, framesCatalog, paidFrames, markFramesPaid } = useStudio();
  const [weddingModalOpen, setWeddingModalOpen] = useState(false);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoOrder, setPromoOrder] = useState<PromoQrisOrderResponse | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [landingConfig, setLandingConfig] = useState<LandingConfigData>(DEFAULT_LANDING_CONFIG);
  const [pricingConfig, setPricingConfig] = useState<PricingConfigData>(DEFAULT_PRICING_CONFIG);
  const [cmsStickers, setCmsStickers] = useState<CmsStickerAsset[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(DEFAULT_TESTIMONIALS);
  const [testimonialFilter, setTestimonialFilter] = useState<'ALL' | TestimonialCategory>('ALL');
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState<number | null>(null);
  const testimonialTrackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollTstPrev, setCanScrollTstPrev] = useState(false);
  const [canScrollTstNext, setCanScrollTstNext] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);

  useEffect(() => {
    void fetchLandingConfig().then(setLandingConfig);
    void fetchPricingConfig().then(setPricingConfig);
    void fetchCmsStickers().then(setCmsStickers);
    void fetchTestimonials().then(setTestimonials);
  }, []);

  const minEventPrice =
    pricingConfig.eventPackages.length > 0
      ? Math.min(...pricingConfig.eventPackages.map((p) => p.price))
      : 240000;

  const visibleTestimonials = testimonials.filter((item) =>
    testimonialFilter === 'ALL' ? true : item.category === testimonialFilter
  );

  const syncTestimonialScrollButtons = useCallback(() => {
    const track = testimonialTrackRef.current;
    if (!track) return;
    setCanScrollTstPrev(track.scrollLeft > 4);
    setCanScrollTstNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const track = testimonialTrackRef.current;
    if (track) track.scrollLeft = 0;
    const raf = window.requestAnimationFrame(syncTestimonialScrollButtons);
    window.addEventListener('resize', syncTestimonialScrollButtons);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncTestimonialScrollButtons);
    };
  }, [testimonialFilter, visibleTestimonials.length, syncTestimonialScrollButtons]);

  const scrollTestimonialTrack = (direction: -1 | 1) => {
    const track = testimonialTrackRef.current;
    if (!track) return;
    const step = Math.max(260, Math.round(track.clientWidth * 0.78));
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({
      left: direction * step,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  useEffect(() => {
    if (!weddingModalOpen && !promoModalOpen && !mobileNavOpen && activeTestimonialIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWeddingModalOpen(false);
        setPromoModalOpen(false);
        setMobileNavOpen(false);
        setActiveTestimonialIdx(null);
      }
      if (activeTestimonialIdx !== null && visibleTestimonials.length > 1) {
        if (e.key === 'ArrowRight') {
          setActiveTestimonialIdx((idx) =>
            idx === null ? null : (idx + 1) % visibleTestimonials.length
          );
        }
        if (e.key === 'ArrowLeft') {
          setActiveTestimonialIdx((idx) =>
            idx === null
              ? null
              : (idx - 1 + visibleTestimonials.length) % visibleTestimonials.length
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [weddingModalOpen, promoModalOpen, mobileNavOpen, activeTestimonialIdx, visibleTestimonials.length]);

  const promoFrameIds = landingConfig.promoFrameIds ?? [];
  const promoIncludedFrames = framesCatalog.filter((f) => promoFrameIds.includes(f.id));
  const promoPrice = landingConfig.promoPrice ?? 0;
  const promoAllUnlocked =
    promoIncludedFrames.length > 0 &&
    promoIncludedFrames.every((f) => !f.isPremium || Boolean(paidFrames[f.id]));

  const handleOpenPromoBundle = async () => {
    setPromoModalOpen(true);
    setPromoOrder(null);
  };

  const handleClaimOrPayPromo = async () => {
    if (promoBusy) return;
    setPromoBusy(true);
    try {
      const res = await createPromoQrisCharge();
      if (res.free || res.paymentStatus === 'SETTLEMENT') {
        markFramesPaid(res.frameIds.length > 0 ? res.frameIds : promoFrameIds);
        setPromoModalOpen(false);
        setPromoOrder(null);
        router.push('/select');
        return;
      }
      setPromoOrder(res);
    } finally {
      setPromoBusy(false);
    }
  };

  const handleConfirmPromoPayment = async () => {
    if (!promoOrder || promoBusy) return;
    setPromoBusy(true);
    try {
      const verified = await confirmDemoPromoPayment(promoOrder.orderId);
      const unlockIds = verified.frameIds.length > 0 ? verified.frameIds : promoFrameIds;
      markFramesPaid(unlockIds);
      setPromoOrder(null);
      setPromoModalOpen(false);
      router.push('/select');
    } finally {
      setPromoBusy(false);
    }
  };

  const landingFrames = framesCatalog.filter((f) => f.showOnLanding);
  const displayShowcase =
    landingFrames.length > 0 ? landingFrames : framesCatalog.slice(0, 6);

  const campaignTagLower = landingConfig.campaignTag.trim().toLowerCase();
  const campaignFrames = landingConfig.campaignEnabled
    ? framesCatalog.filter((f) => f.category.toLowerCase() === campaignTagLower)
    : [];
  const campaignStickers = landingConfig.campaignEnabled
    ? cmsStickers.filter((s) => s.category.toLowerCase() === campaignTagLower)
    : [];

  const handleChooseSampleFrame = (frameId: string) => {
    setFrameById(frameId);
    router.push('/select');
  };

  const handleCopyPromoCode = async () => {
    if (!landingConfig.promoCode) return;
    try {
      await navigator.clipboard.writeText(landingConfig.promoCode);
      setCopiedPromo(true);
      window.setTimeout(() => setCopiedPromo(false), 2000);
    } catch {
      setCopiedPromo(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Header Navbar (User-Facing Only - CMS Login is at /admin) */}
      <header className="w-full bg-warm-cream border-b-2 border-outline-variant/60 sticky top-0 z-30">
        <div className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin py-gutter-sm md:py-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={mobileNavOpen}
              aria-controls="landing-mobile-drawer"
              className="md:hidden cheezu-press w-10 h-10 inline-flex items-center justify-center rounded-xl bg-butter-white border-2 border-caramel-brown text-caramel-brown"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                menu
              </span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center rounded-sm shrink-0"
              aria-label="Beranda Cheezu"
            >
              <img
                src="/brand/cheezu-logo.png"
                alt="cheezu"
                width={150}
                height={40}
                className="h-8 sm:h-10 w-auto object-contain"
              />
            </Link>
            <span className="hidden sm:inline-flex">
              <StudioStatusBadge variant="cheddar" label={landingConfig.announcementText} />
            </span>
          </div>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-gutter-lg">
            <a
              href="#contoh-frame"
              className="font-label text-label-lg text-caramel-brown hover:text-muted-cocoa transition-colors"
            >
              Contoh Hasil
            </a>
            <a
              href="#cara-kerja"
              className="font-label text-label-lg text-caramel-brown hover:text-muted-cocoa transition-colors"
            >
              Fitur Studio
            </a>
            <Link
              href="/select"
              className="font-label text-label-lg text-caramel-brown hover:text-muted-cocoa transition-colors"
            >
              Pilih Frame
            </Link>
            <Link
              href="/ldr"
              className="font-label text-label-lg text-caramel-brown hover:text-muted-cocoa transition-colors"
            >
              LDR Room
            </Link>
            <button
              type="button"
              onClick={() => setWeddingModalOpen(true)}
              className="font-label text-label-lg text-caramel-brown hover:text-muted-cocoa transition-colors"
            >
              Paket Event
            </button>
            <a
              href="#testimoni"
              className="font-label text-label-lg text-caramel-brown hover:text-muted-cocoa transition-colors"
            >
              Testimoni
            </a>
          </nav>

          <Link
            href="/select"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] hover:bg-primary-container font-label text-label-md transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              photo_camera
            </span>
            <span>Mulai Foto</span>
          </Link>
        </div>
      </header>

      {/* Mobile Navigation Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi Cheezu"
          onClick={() => setMobileNavOpen(false)}
          className="md:hidden cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex justify-start"
        >
          <aside
            id="landing-mobile-drawer"
            onClick={(e) => e.stopPropagation()}
            className="cheezu-drawer-left w-72 max-w-[85vw] h-full bg-butter-white border-r-2 border-caramel-brown shadow-[6px_0_0_#4A3B32] p-gutter-md flex flex-col justify-between overflow-y-auto"
          >
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between pb-3 border-b-2 border-outline-variant/60">
                <div className="flex flex-col">
                  <img
                    src="/brand/cheezu-logo.png"
                    alt="cheezu"
                    width={130}
                    height={35}
                    className="h-8 w-auto object-contain self-start"
                  />
                  <span className="font-label text-[11px] text-on-surface-variant mt-0.5">
                    {landingConfig.announcementText}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup menu navigasi"
                  className="cheezu-press w-9 h-9 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              <nav aria-label="Daftar menu mobile" className="flex flex-col gap-1.5">
                <a
                  href="#contoh-frame"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    grid_view
                  </span>
                  <span>Contoh Hasil</span>
                </a>
                <a
                  href="#cara-kerja"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span>Fitur Studio</span>
                </a>
                <a
                  href="#paket-event"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    celebration
                  </span>
                  <span>Paket Event</span>
                </a>
                <a
                  href="#testimoni"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    photo_album
                  </span>
                  <span>Testimoni &amp; Galeri</span>
                </a>
                <Link
                  href="/select"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    filter_frames
                  </span>
                  <span>Pilih Frame</span>
                </Link>
                <Link
                  href="/ldr"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    group
                  </span>
                  <span>LDR Room</span>
                </Link>
                <Link
                  href="/admin"
                  onClick={() => setMobileNavOpen(false)}
                  className="cheezu-press flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-warm-cream/60 hover:bg-warm-cream border border-transparent hover:border-caramel-brown font-label text-label-md text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    admin_panel_settings
                  </span>
                  <span>Admin Portal</span>
                </Link>
              </nav>
            </div>

            <div className="pt-gutter-md border-t border-outline-variant/60 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setWeddingModalOpen(true);
                }}
                className="cheezu-press w-full px-4 py-2.5 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-md"
              >
                Lihat Ringkasan Paket
              </button>
              <Link
                href="/select"
                onClick={() => setMobileNavOpen(false)}
                className="cheezu-press w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  photo_camera
                </span>
                <span>Mulai Foto Sekarang</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      <main className="flex-1">
        {/* Promo Banner from CMS (compact on mobile, unlocks promoFrameIds on purchase) */}
        {landingConfig.promoEnabled && (
          <section
            aria-label="Promo aktif"
            className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pt-3 sm:pt-gutter-lg"
          >
            <div className="bg-primary-container border-2 border-caramel-brown rounded-xl sm:rounded-2xl p-3 sm:p-gutter-md lg:px-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-gutter-md">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-gutter-md min-w-0">
                <div className="flex items-center gap-2">
                  <span className="shrink-0 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full bg-strawberry-pink text-on-tertiary border border-caramel-brown sm:border-2 font-label text-[10px] sm:text-label-sm">
                    {landingConfig.promoBadge}
                  </span>
                  {promoIncludedFrames.length > 0 && (
                    <span className="sm:hidden px-2 py-0.5 rounded-full bg-butter-white border border-caramel-brown font-label text-[10px] text-caramel-brown tabular-nums">
                      {promoIncludedFrames.length} Frame ·{' '}
                      {promoPrice > 0 ? formatCurrencyIdr(promoPrice) : 'Gratis'}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-title text-label-lg sm:text-title-md text-caramel-brown leading-snug">
                    {landingConfig.promoTitle}
                  </p>
                  <p className="font-body text-[12px] sm:text-body-sm text-on-surface-variant line-clamp-2 sm:line-clamp-none">
                    {landingConfig.promoSubtitle}
                  </p>
                  {promoIncludedFrames.length > 0 && (
                    <p className="hidden sm:block font-label text-[11px] text-caramel-brown/90 mt-0.5">
                      Frame termasuk: {promoIncludedFrames.map((f) => f.name).join(', ')} (
                      {promoPrice > 0 ? formatCurrencyIdr(promoPrice) : 'Gratis'})
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                {landingConfig.promoCode && (
                  <button
                    type="button"
                    onClick={() => void handleCopyPromoCode()}
                    className="cheezu-press inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-butter-white border-2 border-dashed border-caramel-brown font-label text-label-sm sm:text-label-md hover:bg-warm-cream"
                  >
                    <span className="material-symbols-outlined text-[14px] sm:text-[16px]" aria-hidden="true">
                      confirmation_number
                    </span>
                    <span>
                      {copiedPromo ? 'Disalin' : landingConfig.promoCode}
                    </span>
                  </button>
                )}
                {promoIncludedFrames.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleOpenPromoBundle()}
                    className="cheezu-press inline-flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_2px_0_#4A3B32] sm:shadow-[0_3px_0_#4A3B32] font-label text-label-sm sm:text-label-md tabular-nums"
                  >
                    <span>
                      {promoAllUnlocked
                        ? 'Frame Terbuka - Ke Studio'
                        : promoPrice > 0
                          ? `Beli Promo ${formatCurrencyIdr(promoPrice)}`
                          : 'Klaim Frame Gratis'}
                    </span>
                  </button>
                ) : (
                  <Link
                    href="/select"
                    className="cheezu-press inline-flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_2px_0_#4A3B32] sm:shadow-[0_3px_0_#4A3B32] font-label text-label-sm sm:text-label-md"
                  >
                    <span>Pakai di Studio</span>
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Hero Split-Screen Section (Elevated Hero Focal Card) */}
        <section className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin py-gutter-xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl items-center">
            {/* Left Column */}
            <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-gutter-lg">
              <HeroMascotRow />

              <div className="flex flex-col gap-gutter-md">
                <h1 className="font-display text-display-md-mobile lg:text-display-md text-caramel-brown text-balance">
                  {landingConfig.heroTitle}
                </h1>
                <p className="font-body text-body-lg text-on-surface-variant text-pretty max-w-lg">
                  {landingConfig.heroSubtitle}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch gap-gutter-sm w-full max-w-md">
                <Link
                  href="/select"
                  className="cheezu-press inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_1px_0_#4A3B32]"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="font-label text-label-lg">Mulai Foto Sekarang - Gratis!</span>
                </Link>

                <Link
                  href="/ldr"
                  className="cheezu-press inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-butter-white text-caramel-brown border-2 border-matcha-green hover:bg-secondary-container"
                >
                  <span className="material-symbols-outlined text-[20px] text-on-secondary" aria-hidden="true">
                    group
                  </span>
                  <span className="font-label text-label-lg">Foto Bareng Teman (LDR Room)</span>
                </Link>
              </div>

              <TrustBadges />
            </div>

            {/* Right Column: Cozy Booth Illustration + Floating Live Strip Preview */}
            <div className="relative flex justify-center">
              <div
                className="relative w-full max-w-[500px] bg-butter-white border-2 border-caramel-brown shadow-[0_6px_0_#E6D8C5] p-gutter-md"
                style={{ borderRadius: '32px' }}
              >
                <div className="-top-5 -right-4 absolute rotate-12 pointer-events-none z-10">
                  <StickerSvg id="daisy" className="w-12 h-12" />
                </div>
                <div className="-bottom-4 -left-4 absolute -rotate-12 pointer-events-none z-10">
                  <StickerSvg id="cheese" className="w-12 h-12" />
                </div>

                {/* Floating Mini Result Card */}
                <div className="hidden sm:flex flex-col gap-1 w-28 bg-butter-white border-2 border-caramel-brown rounded-xl p-1.5 shadow-[0_4px_0_#4A3B32] absolute -bottom-6 -right-4 rotate-3 z-20">
                  <div className="flex flex-col gap-1 bg-primary-container p-1 rounded-md border border-caramel-brown">
                    {DEFAULT_SAMPLE_PHOTOS.slice(0, 3).map((src, i) => (
                      <img
                        key={i}
                        src={src}
                        width={96}
                        height={72}
                        alt={`Contoh hasil pose ${i + 1}`}
                        className="w-full aspect-[4/3] object-cover rounded-sm border border-caramel-brown"
                      />
                    ))}
                  </div>
                  <span className="font-display text-[10px] text-center text-caramel-brown">
                    Instant 4-Cut
                  </span>
                </div>

                <div className="flex items-center justify-between px-gutter-sm pb-gutter-sm">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-3 h-3 rounded-full bg-strawberry-pink border-2 border-caramel-brown" />
                    <span className="w-3 h-3 rounded-full bg-cheddar-yellow border-2 border-caramel-brown" />
                    <span className="w-3 h-3 rounded-full bg-matcha-green border-2 border-caramel-brown" />
                  </div>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    studio.cheezu.id
                  </span>
                </div>

                <div className="w-full aspect-square rounded-xl border-2 border-caramel-brown overflow-hidden bg-surface-container">
                  <img
                    src="/illustrations/cozy-booth.svg"
                    width={500}
                    height={500}
                    fetchPriority="high"
                    alt="Ilustrasi photo booth bergaya kafe Korea dengan tirai biru langit, tanaman pot, dan bunga daisy"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Seasonal Campaign Showcase (when enabled in CMS, e.g. Ramadhan, Lebaran, Wisuda) */}
        {landingConfig.campaignEnabled && (
          <section className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pb-section">
            <div
              className="border-2 border-caramel-brown rounded-2xl p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg"
              style={{ backgroundColor: landingConfig.campaignAccentHex || '#84A98C' }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown font-label text-label-sm">
                      {landingConfig.campaignBadge}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-sm">
                      {landingConfig.campaignName}
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-lg text-caramel-brown">
                    {landingConfig.campaignTitle}
                  </h2>
                  <p className="font-body text-body-md text-caramel-brown/90 max-w-2xl">
                    {landingConfig.campaignSubtitle}
                  </p>
                </div>

                <Link
                  href={`/select?campaign=${encodeURIComponent(landingConfig.campaignTag)}`}
                  className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] hover:bg-primary-container font-label text-label-lg"
                >
                  <span>Buka Tema {landingConfig.campaignName}</span>
                </Link>
              </div>

              {campaignFrames.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                  {campaignFrames.slice(0, 4).map((frame) => (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => handleChooseSampleFrame(frame.id)}
                      className="cheezu-card-hover cheezu-press text-left bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm truncate">{frame.name}</span>
                        <span className="px-2 py-0.5 rounded-full bg-primary-container border border-caramel-brown font-label text-label-sm">
                          {frame.badgeText}
                        </span>
                      </div>
                      <div className="bg-warm-cream rounded-lg p-2 flex justify-center">
                        <FramePreviewCard frame={frame} compact />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {campaignStickers.length > 0 && (
                <div className="bg-butter-white border-2 border-caramel-brown rounded-xl px-4 py-3 flex flex-wrap items-center gap-3">
                  <span className="font-label text-label-md text-caramel-brown">
                    Stiker Spesial {landingConfig.campaignName}:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {campaignStickers.slice(0, 8).map((st) => (
                      <div
                        key={st.id}
                        className="w-10 h-10 rounded-lg bg-warm-cream border border-caramel-brown p-1 flex items-center justify-center"
                        title={st.name}
                      >
                        <img
                          src={st.imageUrl}
                          width={32}
                          height={32}
                          alt={st.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Showcase: Contoh Hasil Frame & Layout CMS (Flat ground cards, lift on hover) */}
        <section id="contoh-frame" className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pb-section">
          <div className="flex flex-wrap items-end justify-between gap-gutter-sm mb-gutter-lg">
            <div>
              <h2 className="font-headline text-headline-lg text-caramel-brown">
                Contoh Hasil Frame Studio
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Klik salah satu bingkai di bawah untuk langsung memulai sesi foto.
              </p>
            </div>
            <Link
              href="/select"
              className="px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-primary-container font-label text-label-md transition-colors"
            >
              Lihat Semua Frame ({framesCatalog.length})
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {displayShowcase.map((frame, index) => {
              const isFeatured = landingConfig.featuredFrameIds.includes(frame.id);
              const staggerDelays = [0, 50, 90, 120, 140, 160];
              return (
                <button
                  key={frame.id}
                  type="button"
                  onClick={() => handleChooseSampleFrame(frame.id)}
                  style={{ animationDelay: `${staggerDelays[index] ?? 160}ms` }}
                  className="cheezu-stagger-item cheezu-card-hover cheezu-press text-left bg-butter-white border-2 border-caramel-brown rounded-2xl p-gutter-md flex flex-col justify-between gap-gutter-md hover:shadow-[0_6px_0_#E6D8C5]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-title text-title-lg text-caramel-brown">{frame.name}</h3>
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {frame.category} · {frame.slotCount || 4} Foto
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border-2 border-caramel-brown font-label text-label-sm shrink-0 ${
                        frame.isPremium
                          ? 'bg-cheddar-yellow text-on-primary'
                          : isFeatured
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {frame.badgeText || (frame.price > 0 ? `Rp${frame.price.toLocaleString('id-ID')}` : 'Gratis')}
                    </span>
                  </div>

                  <div className="flex-1 flex items-center justify-center bg-warm-cream rounded-xl p-gutter-sm">
                    <FramePreviewCard frame={frame} />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {frame.overlayUrl ? 'Template Canva PNG' : 'Frame Studio Cheezu'}
                    </span>
                    <span className="font-label text-label-md text-caramel-brown underline">
                      Pakai Frame Ini
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Asymmetric Editorial Split: Kemampuan Studio (whitespace + typography) + Paket Event */}
        <section id="cara-kerja" className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pb-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            {/* Left 7 cols: Open editorial rhythm without nested boxes */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-lg text-caramel-brown">
                  Dirancang Seperti Studio Foto Korea di Browser
                </h2>
                <p className="font-body text-body-md text-on-surface-variant mt-1">
                  Semua alat pencahayaan, filter warna, hingga foto jarak jauh berjalan langsung di peramban HP maupun laptop.
                </p>
              </div>

              <div className="divide-y-2 divide-outline-variant border-t-2 border-b-2 border-outline-variant">
                {STUDIO_CAPABILITIES.map((item) => (
                  <div key={item.num} className="py-4 flex items-baseline gap-gutter-md">
                    <span className="font-display text-title-lg text-cheddar-yellow shrink-0 tabular-nums">
                      {item.num}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-md text-caramel-brown">{item.title}</h3>
                      <p className="font-body text-body-sm text-on-surface-variant">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 5 cols: Event & Kiosk Package Card */}
            <div className="lg:col-span-5 bg-secondary-container border-2 border-caramel-brown rounded-2xl p-gutter-lg flex flex-col gap-gutter-md">
              <span className="self-start px-3 py-1 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm">
                Layanan Kiosk &amp; Acara
              </span>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Sewa Photobooth untuk Wedding, Wisuda, atau Event Kampus
              </h2>
              <p className="font-body text-body-md text-on-secondary-container">
                Tersedia sewa kiosk fisik dengan cetak instan Polaroid 2x3 inci, frame custom acara, dan galeri digital 15 hari mulai {formatCurrencyIdr(minEventPrice)}.
              </p>

              <div className="flex flex-wrap gap-gutter-sm pt-2">
                <button
                  type="button"
                  onClick={() => setWeddingModalOpen(true)}
                  className="cheezu-press px-5 py-2.5 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-warm-cream font-label text-label-md"
                >
                  Lihat Rincian Paket
                </button>
                <Link
                  href="/select"
                  className="cheezu-press px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
                >
                  Coba Studio Online
                </Link>
              </div>
            </div>
          </div>

          {/* Paket Wedding & Event showcase driven by Admin CMS */}
          <div id="paket-event" className="mt-gutter-xl pt-gutter-lg border-t-2 border-outline-variant/60 flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Paket Sewa &amp; Acara
                </span>
                <h3 className="font-headline text-headline-md text-caramel-brown">
                  Pilihan Paket Kiosk, Wedding &amp; Event
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWeddingModalOpen(true)}
                className="cheezu-press px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm"
              >
                Buka Ringkasan Paket
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              {pricingConfig.eventPackages.map((pkg, idx) => {
                const points = pkg.points && pkg.points.length > 0 ? pkg.points : [pkg.description];
                return (
                  <article
                    key={pkg.id}
                    className={`rounded-2xl border-2 border-caramel-brown overflow-hidden flex flex-col justify-between ${
                      pkg.highlighted
                        ? 'bg-primary-container shadow-[0_6px_0_#4A3B32]'
                        : idx % 2 === 0
                          ? 'bg-butter-white shadow-[0_6px_0_#E6D8C5]'
                          : 'bg-tertiary-container/50 shadow-[0_6px_0_#E6D8C5]'
                    }`}
                  >
                    <div>
                      {pkg.imageUrl ? (
                        <div className="w-full aspect-[3/2] bg-warm-cream border-b-2 border-caramel-brown overflow-hidden">
                          <img
                            src={pkg.imageUrl}
                            alt={pkg.name}
                            width={480}
                            height={320}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-full aspect-[3/2] bg-warm-cream border-b-2 border-caramel-brown flex flex-col items-center justify-center gap-1 px-4 text-center">
                          <span className="material-symbols-outlined text-[32px] text-caramel-brown" aria-hidden="true">
                            photo_camera
                          </span>
                          <span className="font-label text-label-sm text-caramel-brown">
                            {pkg.name}
                          </span>
                        </div>
                      )}

                      <div className="p-gutter-md flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-title text-title-md text-caramel-brown">{pkg.name}</h4>
                          {pkg.highlighted && (
                            <span className="px-2.5 py-0.5 rounded-full bg-cheddar-yellow border border-caramel-brown font-label text-[11px]">
                              Unggulan
                            </span>
                          )}
                        </div>
                        <p className="font-display text-headline-sm text-caramel-brown tabular-nums">
                          {formatCurrencyIdr(pkg.price)}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          {pkg.description}
                        </p>
                        <ul className="mt-1 flex flex-col gap-1.5 border-t border-caramel-brown/20 pt-2">
                          {points.map((point, ptIdx) => (
                            <li key={ptIdx} className="flex items-start gap-2 font-body text-body-sm text-caramel-brown">
                              <span
                                className="material-symbols-outlined text-[16px] text-matcha-green shrink-0 mt-0.5"
                                aria-hidden="true"
                              >
                                check_circle
                              </span>
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="px-gutter-md pb-gutter-md pt-2">
                      <Link
                        href={`/booking?package=${encodeURIComponent(pkg.id)}`}
                        className="cheezu-press w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown font-label text-label-md"
                      >
                        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                          event_available
                        </span>
                        <span>Booking Paket Ini</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Testimonials & User Moments Gallery Grid + Pop-up Lightbox */}
        <section
          id="testimoni"
          className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin py-section border-t-2 border-outline-variant/60 flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Dokumentasi &amp; Kata Mereka
              </span>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Serunya Pakai Cheezu di Studio, Kiosk &amp; Wedding
              </h2>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter galeri testimoni">
              {TESTIMONIAL_FILTERS.map((f) => {
                const active = testimonialFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTestimonialFilter(f.id);
                      setActiveTestimonialIdx(null);
                    }}
                    className={`cheezu-press px-3.5 py-1.5 rounded-full border-2 border-caramel-brown font-label text-label-sm ${
                      active
                        ? 'bg-cheddar-yellow text-on-primary shadow-[0_2px_0_#4A3B32]'
                        : 'bg-butter-white text-caramel-brown hover:bg-surface-container'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative">
            {canScrollTstPrev && (
              <div className="pointer-events-none absolute inset-y-0 left-1 sm:-left-4 z-10 flex items-center">
                <button
                  type="button"
                  onClick={() => scrollTestimonialTrack(-1)}
                  aria-label="Geser galeri ke kiri"
                  className="cheezu-press pointer-events-auto w-10 h-10 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] flex items-center justify-center hover:bg-warm-cream"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chevron_left
                  </span>
                </button>
              </div>
            )}

            <div
              ref={testimonialTrackRef}
              onScroll={syncTestimonialScrollButtons}
              className="cheezu-carousel-track flex gap-gutter-md overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1"
            >
              {visibleTestimonials.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTestimonialIdx(idx)}
                  className="cheezu-press cheezu-card-hover shrink-0 snap-start w-[72vw] sm:w-[270px] lg:w-[272px] group text-left bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_5px_0_#E6D8C5] p-2.5 flex flex-col gap-2"
                >
                  <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-caramel-brown bg-warm-cream">
                    <img
                      src={item.imageUrl}
                      alt={`${item.name} - ${item.eventLabel}`}
                      width={400}
                      height={300}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-butter-white/95 border border-caramel-brown font-label text-[10px] text-caramel-brown">
                      {item.category}
                    </span>
                  </div>
                  <div className="px-1 flex flex-col gap-1">
                    <span className="font-title text-title-sm text-caramel-brown truncate">
                      {item.name}
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant line-clamp-2">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {canScrollTstNext && (
              <div className="pointer-events-none absolute inset-y-0 right-1 sm:-right-4 z-10 flex items-center">
                <button
                  type="button"
                  onClick={() => scrollTestimonialTrack(1)}
                  aria-label="Geser galeri ke kanan"
                  className="cheezu-press pointer-events-auto w-10 h-10 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] flex items-center justify-center hover:bg-warm-cream"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
              </div>
            )}
          </div>

          {(canScrollTstPrev || canScrollTstNext) && (
            <p className="font-label text-[11px] text-on-surface-variant text-center sm:text-right">
              Geser ke samping atau klik panah untuk melihat {visibleTestimonials.length} dokumentasi.
            </p>
          )}
        </section>
      </main>

      <footer className="w-full border-t-2 border-outline-variant/60 bg-butter-white/60">
        <div className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-3">
            <span className="font-display text-title-lg text-caramel-brown">cheezu</span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Studio Photo Booth Online · Foto otomatis terhapus aman dalam 15 hari.
            </span>
          </div>
          <div className="flex items-center gap-4 font-label text-label-sm text-on-surface-variant">
            <Link href="/select" className="hover:text-caramel-brown">
              Studio
            </Link>
            <Link href="/booking" className="hover:text-caramel-brown">
              Booking Event
            </Link>
            <Link href="/ldr" className="hover:text-caramel-brown">
              LDR Room
            </Link>
            <Link href="/admin" className="hover:text-caramel-brown">
              Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Testimonial & Documentation Photo Pop-up Lightbox */}
      {activeTestimonialIdx !== null && visibleTestimonials[activeTestimonialIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="testimonial-lightbox-title"
          onClick={() => setActiveTestimonialIdx(null)}
          className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/60 flex items-center justify-center p-gutter-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cheezu-modal-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_8px_0_#4A3B32] p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="self-start px-2.5 py-0.5 rounded-full bg-primary-container border border-caramel-brown font-label text-[11px]">
                  {visibleTestimonials[activeTestimonialIdx].category} ·{' '}
                  {visibleTestimonials[activeTestimonialIdx].eventLabel}
                </span>
                <h3
                  id="testimonial-lightbox-title"
                  className="font-headline text-headline-sm text-caramel-brown mt-1"
                >
                  {visibleTestimonials[activeTestimonialIdx].name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTestimonialIdx(null)}
                aria-label="Tutup pop up foto dokumentasi"
                className="cheezu-press shrink-0 w-9 h-9 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="w-full rounded-xl overflow-hidden border-2 border-caramel-brown bg-warm-cream max-h-[55vh] flex items-center justify-center">
              <img
                src={visibleTestimonials[activeTestimonialIdx].imageUrl}
                alt={visibleTestimonials[activeTestimonialIdx].name}
                width={900}
                height={675}
                className="w-full h-auto max-h-[55vh] object-contain"
              />
            </div>

            <blockquote className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md font-body text-body-md text-caramel-brown">
              &ldquo;{visibleTestimonials[activeTestimonialIdx].quote}&rdquo;
            </blockquote>

            {visibleTestimonials.length > 1 && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setActiveTestimonialIdx((idx) =>
                      idx === null
                        ? null
                        : (idx - 1 + visibleTestimonials.length) % visibleTestimonials.length
                    )
                  }
                  className="cheezu-press inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Sebelumnya</span>
                </button>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {activeTestimonialIdx + 1} / {visibleTestimonials.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveTestimonialIdx((idx) =>
                      idx === null ? null : (idx + 1) % visibleTestimonials.length
                    )
                  }
                  className="cheezu-press inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-sm"
                >
                  <span>Berikutnya</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Promo Bundle Modal: shows unlockable frames & QRIS bundle checkout */}
      {promoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-modal-title"
          onClick={() => setPromoModalOpen(false)}
          className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/60 flex items-center justify-center p-gutter-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cheezu-modal-panel w-full max-w-lg max-h-[90vh] overflow-y-auto bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_8px_0_#4A3B32] p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-strawberry-pink text-on-tertiary border border-caramel-brown font-label text-[11px]">
                  {landingConfig.promoBadge}
                </span>
                <h2 id="promo-modal-title" className="font-headline text-headline-sm text-caramel-brown mt-1">
                  {landingConfig.promoTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                aria-label="Tutup modal promo"
                className="cheezu-press shrink-0 w-9 h-9 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <p className="font-body text-body-sm text-on-surface-variant">
              {landingConfig.promoSubtitle}
            </p>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm text-caramel-brown">
                Frame yang Terbuka Otomatis ({promoIncludedFrames.length}):
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {promoIncludedFrames.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border-2 border-caramel-brown bg-warm-cream p-2 flex flex-col gap-1 items-center text-center"
                  >
                    <div className="w-16">
                      <FramePreviewCard frame={item} compact />
                    </div>
                    <span className="font-title text-label-md text-caramel-brown truncate w-full">
                      {item.name}
                    </span>
                    <span className="font-label text-[10px] text-on-surface-variant">
                      {paidFrames[item.id] || !item.isPremium ? 'Sudah Terbuka' : 'Termasuk Promo'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {promoOrder && !promoOrder.free && (
              <div className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col items-center text-center gap-2">
                <p className="font-label text-label-sm text-caramel-brown tabular-nums">
                  Order: {promoOrder.orderId} · {formatCurrencyIdr(promoOrder.amount)}
                </p>
                <div className="w-36 h-36 rounded-xl bg-butter-white border-2 border-caramel-brown p-2 flex items-center justify-center">
                  {promoOrder.qrisImageUrl ? (
                    <img
                      src={promoOrder.qrisImageUrl}
                      alt="Kode QRIS Paket Promo Cheezu"
                      width={132}
                      height={132}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrisGraphic />
                  )}
                </div>
                <p className="font-body text-[12px] text-on-surface-variant">
                  {promoOrder.mode === 'midtrans'
                    ? 'Pindai QRIS dengan GoPay, OVO, DANA, atau mobile banking.'
                    : 'Mode demo lokal aktif. Klik konfirmasi untuk membuka semua frame promo di Studio.'}
                </p>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                className="cheezu-press px-4 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm"
              >
                Tutup
              </button>
              {promoAllUnlocked ? (
                <Link
                  href="/select"
                  onClick={() => setPromoModalOpen(false)}
                  className="cheezu-press px-5 py-2 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown font-label text-label-md"
                >
                  Pakai Frame di Studio
                </Link>
              ) : promoOrder && !promoOrder.free ? (
                <button
                  type="button"
                  disabled={promoBusy}
                  onClick={() => void handleConfirmPromoPayment()}
                  className="cheezu-press px-5 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
                >
                  {promoBusy ? 'Membuka Frame...' : 'Konfirmasi & Buka Semua Frame'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={promoBusy}
                  onClick={() => void handleClaimOrPayPromo()}
                  className="cheezu-press px-5 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md tabular-nums disabled:opacity-60"
                >
                  {promoBusy
                    ? 'Memproses...'
                    : promoPrice > 0
                      ? `Bayar QRIS ${formatCurrencyIdr(promoPrice)} & Buka Semua`
                      : 'Klaim Gratis & Buka Semua Frame'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Wedding / Event Packages Modal (closable via Escape or backdrop click) */}
      {weddingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wedding-modal-title"
          onClick={() => setWeddingModalOpen(false)}
          className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cheezu-modal-panel w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="wedding-modal-title" className="font-headline text-headline-md text-caramel-brown">
                Paket Wedding &amp; Event Cheezu
              </h2>
              <button
                type="button"
                onClick={() => setWeddingModalOpen(false)}
                className="w-9 h-9 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
                aria-label="Tutup modal paket event"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Bawa kiosk fisik Cheezu + galeri QR instan ke acara kampus, ulang tahun, atau pernikahanmu.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              {pricingConfig.eventPackages.map((pkg, idx) => {
                const points = pkg.points && pkg.points.length > 0 ? pkg.points : [pkg.description];
                return (
                  <div
                    key={pkg.id}
                    className={
                      pkg.highlighted
                        ? 'bg-primary-container border-2 border-cheddar-yellow rounded-xl p-gutter-md flex flex-col gap-1.5'
                        : idx % 2 === 0
                          ? 'bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-1.5'
                          : 'bg-tertiary-container border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-1.5'
                    }
                  >
                    {pkg.imageUrl && (
                      <div className="w-full aspect-[3/2] rounded-lg overflow-hidden border border-caramel-brown bg-butter-white mb-1">
                        <img
                          src={pkg.imageUrl}
                          alt={pkg.name}
                          width={320}
                          height={213}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <span className="font-title text-title-sm">{pkg.name}</span>
                    <span
                      className={`font-display text-title-lg tabular-nums ${
                        pkg.highlighted ? 'text-on-primary-container' : 'text-caramel-brown'
                      }`}
                    >
                      {formatCurrencyIdr(pkg.price)}
                    </span>
                    <ul className="flex flex-col gap-1 border-t border-caramel-brown/20 pt-1.5">
                      {points.map((pt, i) => (
                        <li
                          key={i}
                          className={`flex items-start gap-1.5 font-body text-body-sm ${
                            pkg.highlighted ? 'text-on-primary-container' : 'text-on-surface-variant'
                          }`}
                        >
                          <span aria-hidden="true">-</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap justify-between items-center gap-gutter-sm pt-gutter-xs">
              <Link
                href="/select"
                onClick={() => {
                  setFrameById('wedding');
                  setWeddingModalOpen(false);
                }}
                className="font-label text-label-sm text-caramel-brown underline"
              >
                Simulasi Frame Wedding
              </Link>
              <div className="flex gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setWeddingModalOpen(false)}
                  className="cheezu-press px-5 py-2 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-md"
                >
                  Tutup
                </button>
                <Link
                  href="/booking"
                  onClick={() => setWeddingModalOpen(false)}
                  className="cheezu-press px-5 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
                >
                  Booking Paket Event
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
