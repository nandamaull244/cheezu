'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  HeroMascotRow,
  StickerSvg,
  StudioStatusBadge,
  TrustBadges,
} from '@cheezu/ui-kit';
import { FramePreviewCard } from '@/components/FramePreviewCard';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import {
  DEFAULT_LANDING_CONFIG,
  fetchCmsStickers,
  fetchLandingConfig,
  type CmsStickerAsset,
  type LandingConfigData,
} from '@/lib/api';

const HOW_IT_WORKS_STEPS = [
  {
    step: '1',
    title: 'Pilih atau Custom Bingkai',
    desc: 'Pilih 2, 3, 4, atau 6 foto, frame spesial CMS, atau atur warna & pattern bingkai sesukamu.',
    icon: 'dashboard_customize',
    bgClass: 'bg-primary-container',
  },
  {
    step: '2',
    title: 'Pose dengan Studio Lighting',
    desc: 'Aktifkan Warm Ring Light / Golden Hour, Soft Skin, dan 9 filter smartphone favoritmu.',
    icon: 'photo_camera',
    bgClass: 'bg-secondary-container',
  },
  {
    step: '3',
    title: 'Tempel Stiker & Unduh HD',
    desc: 'Geser, perbesar, putar stiker lucu sesuka hati lalu simpan PNG atau format IG Story 9:16.',
    icon: 'auto_awesome',
    bgClass: 'bg-tertiary-container',
  },
];

const FEATURE_CARDS = [
  {
    title: 'Pencahayaan Ala Studio Pro',
    desc: 'Pilih 5 mode Ring Light & Softbox langsung di layar untuk hasil foto lebih cerah dan glowing meski di kamar minim cahaya.',
    badge: 'Pro Lighting',
    icon: 'wb_sunny',
  },
  {
    title: '9 Filter Smartphone Populer',
    desc: 'Dari Natural Glow, Seoul Soft, Retro 90s hingga Dramatic B&W siap pakai saat sesi foto maupun di halaman edit.',
    badge: 'Filter Kekinian',
    icon: 'palette',
  },
  {
    title: 'Foto Bareng Teman LDR',
    desc: 'Buat kode ruangan privat via WebRTC dan foto satu frame berdua secara real-time meskipun beda kota.',
    badge: 'Gratis 100%',
    icon: 'group',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { setFrameById, framesCatalog } = useStudio();
  const [weddingModalOpen, setWeddingModalOpen] = useState(false);
  const [landingConfig, setLandingConfig] = useState<LandingConfigData>(DEFAULT_LANDING_CONFIG);
  const [cmsStickers, setCmsStickers] = useState<CmsStickerAsset[]>([]);
  const [copiedPromo, setCopiedPromo] = useState(false);

  useEffect(() => {
    void fetchLandingConfig().then(setLandingConfig);
    void fetchCmsStickers().then(setCmsStickers);
  }, []);

  const campaignTagLower = landingConfig.campaignTag.trim().toLowerCase();
  const campaignFrames = landingConfig.campaignEnabled
    ? framesCatalog.filter((f) => f.category.toLowerCase() === campaignTagLower)
    : [];
  const campaignStickers = landingConfig.campaignEnabled
    ? cmsStickers.filter((s) => s.category.toLowerCase() === campaignTagLower)
    : [];

  const landingFrames = framesCatalog.filter((f) => f.showOnLanding);
  const displayShowcase =
    landingFrames.length > 0 ? landingFrames : framesCatalog.slice(0, 6);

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
        <div className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin py-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <Link
              href="/"
              className="font-display text-headline-md text-caramel-brown tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel-brown rounded-sm"
            >
              cheezu
            </Link>
            <StudioStatusBadge variant="cheddar" label={landingConfig.announcementText} />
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
              Cara Pakai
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
          </nav>

          <Link
            href="/select"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] hover:bg-primary-container font-label text-label-md transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">photo_camera</span>
            <span>Mulai Foto</span>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Promo Banner from CMS (when active) */}
        {landingConfig.promoEnabled && (
          <section className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pt-gutter-lg">
            <div className="bg-primary-container border-2 border-caramel-brown rounded-xl shadow-[0_5px_0_#E6D8C5] p-gutter-md lg:px-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
              <div className="flex items-start sm:items-center gap-gutter-md">
                <span className="shrink-0 px-3 py-1 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown font-label text-label-sm">
                  {landingConfig.promoBadge}
                </span>
                <div>
                  <p className="font-title text-title-md text-caramel-brown">
                    {landingConfig.promoTitle}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {landingConfig.promoSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {landingConfig.promoCode && (
                  <button
                    type="button"
                    onClick={() => void handleCopyPromoCode()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-butter-white border-2 border-dashed border-caramel-brown font-label text-label-md hover:bg-warm-cream"
                  >
                    <span className="material-symbols-outlined text-[16px]">confirmation_number</span>
                    <span>
                      {copiedPromo ? 'Kode Disalin!' : `Kode: ${landingConfig.promoCode}`}
                    </span>
                  </button>
                )}
                <Link
                  href="/select"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
                >
                  <span>Pakai Sekarang →</span>
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* Hero Split-Screen Section */}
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
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] transition-all duration-shutter-press ease-shutter-press"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="font-label text-label-lg">Mulai Foto Sekarang - Gratis!</span>
                </Link>

                <Link
                  href="/ldr"
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-butter-white text-caramel-brown border-2 border-matcha-green shadow-[0_4px_0_#E6D8C5] hover:bg-secondary-container active:translate-y-[3px] active:shadow-[0_1px_0_#E6D8C5] transition-all duration-shutter-press ease-shutter-press"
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
                        alt={`Preview hasil ${i + 1}`}
                        className="w-full aspect-[4/3] object-cover rounded-sm border border-caramel-brown"
                      />
                    ))}
                  </div>
                  <span className="font-display text-[10px] text-center text-caramel-brown">
                    Instant 4-Cut!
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
              className="border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg"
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
                  className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container font-label text-label-lg"
                >
                  <span>Coba Tema {landingConfig.campaignName} →</span>
                </Link>
              </div>

              {campaignFrames.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                  {campaignFrames.slice(0, 4).map((frame) => (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => handleChooseSampleFrame(frame.id)}
                      className="text-left bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-2 hover:-translate-y-1 transition-transform"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm truncate">{frame.name}</span>
                        <span className="px-2 py-0.5 rounded-full bg-primary-container border border-caramel-brown font-label text-label-sm">
                          {frame.badgeText}
                        </span>
                      </div>
                      <div className="bg-warm-cream border border-outline-variant rounded-lg p-2 flex justify-center">
                        <FramePreviewCard frame={frame} compact />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {campaignStickers.length > 0 && (
                <div className="bg-butter-white/90 border-2 border-caramel-brown rounded-lg px-4 py-3 flex flex-wrap items-center gap-3">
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
                        <img src={st.imageUrl} alt={st.name} className="w-full h-full object-contain" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Showcase: Contoh Hasil Frame & Layout CMS */}
        <section id="contoh-frame" className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pb-section">
          <div className="flex flex-wrap items-end justify-between gap-gutter-sm mb-gutter-lg">
            <div>
              <span className="inline-block px-3 py-0.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown font-label text-label-sm mb-2">
                Galeri Hasil Nyata
              </span>
              <h2 className="font-headline text-headline-lg text-caramel-brown">
                Contoh Hasil Frame & Layout Populer
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Klik salah satu frame di bawah untuk langsung memulai sesi foto dengan template tersebut.
              </p>
            </div>
            <Link
              href="/select"
              className="px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_3px_0_#E6D8C5] hover:bg-primary-container font-label text-label-md"
            >
              Lihat Semua Frame ({framesCatalog.length}) →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {displayShowcase.map((frame) => {
              const isFeatured = landingConfig.featuredFrameIds.includes(frame.id);
              return (
                <button
                  key={frame.id}
                  type="button"
                  onClick={() => handleChooseSampleFrame(frame.id)}
                  className="text-left bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col justify-between gap-gutter-md hover:-translate-y-1 transition-transform duration-shutter-press ease-shutter-press"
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

                  <div className="flex-1 flex items-center justify-center bg-warm-cream border border-outline-variant rounded-lg p-gutter-sm">
                    <FramePreviewCard frame={frame} />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {frame.overlayUrl ? 'Template Canva PNG' : 'Frame Studio Cheezu'}
                    </span>
                    <span className="font-label text-label-md text-caramel-brown underline">
                      Pakai Frame Ini →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Cara Kerja 3 Langkah */}
        <section id="cara-kerja" className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pb-section">
          <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg lg:p-gutter-xl">
            <div className="text-center max-w-xl mx-auto mb-gutter-lg">
              <h2 className="font-headline text-headline-lg text-caramel-brown">
                Foto Studio dalam 3 Langkah Mudah
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Langsung jalan di browser HP maupun laptop tanpa perlu daftar akun.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-10 h-10 rounded-full border-2 border-caramel-brown ${item.bgClass} flex items-center justify-center font-display text-title-md`}
                    >
                      {item.step}
                    </span>
                    <span className="material-symbols-outlined text-[24px] text-caramel-brown">
                      {item.icon}
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-caramel-brown">{item.title}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Fitur Studio Unggulan + Paket Event CTA */}
        <section className="max-w-[1160px] mx-auto px-gutter-md lg:px-page-margin pb-section">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg mb-gutter-xl">
            {FEATURE_CARDS.map((card) => (
              <div
                key={card.title}
                className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_5px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-full bg-surface-container border-2 border-caramel-brown flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">{card.icon}</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-container border border-caramel-brown font-label text-label-sm">
                    {card.badge}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-caramel-brown">{card.title}</h3>
                <p className="font-body text-body-sm text-on-surface-variant">{card.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-secondary-container border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col md:flex-row items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-caramel-brown">
                Butuh Photobooth untuk Wedding, Wisuda, atau Event Kampus?
              </h2>
              <p className="font-body text-body-md text-on-secondary-container">
                Lihat paket kiosk Cheezu lengkap dengan cetak instan dan frame custom acara mulai Rp240.000.
              </p>
            </div>
            <div className="flex flex-wrap gap-gutter-sm shrink-0">
              <button
                type="button"
                onClick={() => setWeddingModalOpen(true)}
                className="px-5 py-2.5 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
              >
                Lihat Paket Event
              </button>
              <Link
                href="/select"
                className="px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
              >
                Coba Gratis Sekarang
              </Link>
            </div>
          </div>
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
            <Link href="/ldr" className="hover:text-caramel-brown">
              LDR Room
            </Link>
            <Link href="/admin" className="hover:text-caramel-brown">
              Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Wedding / Event Packages Modal */}
      {weddingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wedding-modal-title"
          className="fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-xl bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 id="wedding-modal-title" className="font-headline text-headline-md text-caramel-brown">
                Paket Wedding & Event Cheezu
              </h2>
              <button
                type="button"
                onClick={() => setWeddingModalOpen(false)}
                className="w-9 h-9 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
                aria-label="Tutup modal"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Bawa kiosk fisik Cheezu + galeri QR instan ke acara kampus, ulang tahun, atau pernikahanmu.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <div className="bg-warm-cream border-2 border-caramel-brown rounded-lg p-gutter-md flex flex-col gap-1">
                <span className="font-title text-title-sm">Kiosk Saja</span>
                <span className="font-display text-title-lg text-cheddar-yellow">Rp240.000</span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  3 jam sewa kiosk, bingkai standar, galeri digital 15 hari.
                </span>
              </div>
              <div className="bg-primary-container border-2 border-cheddar-yellow rounded-lg p-gutter-md flex flex-col gap-1">
                <span className="font-title text-title-sm">Paket Standar</span>
                <span className="font-display text-title-lg text-on-primary-container">Rp480.000</span>
                <span className="font-body text-body-sm text-on-primary-container">
                  4 jam, operator, bingkai custom, 20 cetak Polaroid.
                </span>
              </div>
              <div className="bg-tertiary-container border-2 border-caramel-brown rounded-lg p-gutter-md flex flex-col gap-1">
                <span className="font-title text-title-sm">Paket Lengkap</span>
                <span className="font-display text-title-lg text-on-tertiary-container">Rp800.000</span>
                <span className="font-body text-body-sm text-on-tertiary-container">
                  5 jam, operator, 40 cetak, galeri privat ZIP, & custom frame.
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setWeddingModalOpen(false)}
                className="px-5 py-2 rounded-full bg-butter-white border-2 border-caramel-brown font-label text-label-md"
              >
                Tutup
              </button>
              <Link
                href="/select"
                onClick={() => {
                  setFrameById('wedding');
                  setWeddingModalOpen(false);
                }}
                className="px-5 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md"
              >
                Coba Frame Wedding
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
