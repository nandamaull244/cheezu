'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminCmsPanel } from '@/components/admin/AdminCmsPanel';
import { AdminDashboardPanel } from '@/components/admin/AdminDashboardPanel';
import { AdminKioskPanel } from '@/components/admin/AdminKioskPanel';
import { AdminPackagesPanel } from '@/components/admin/AdminPackagesPanel';
import { AdminPaymentsPanel } from '@/components/admin/AdminPaymentsPanel';
import { AdminSessionsPanel } from '@/components/admin/AdminSessionsPanel';
import { AdminStoragePanel } from '@/components/admin/AdminStoragePanel';
import { useStudio } from '@/context/StudioContext';
import {
  adminLogin,
  clearAdminToken,
  DEFAULT_LANDING_CONFIG,
  fetchAdminMe,
  fetchAdminStats,
  fetchCmsStickers,
  fetchLandingConfig,
  triggerRetentionCleanup,
  type AdminDashboardStats,
  type AdminProfile,
  type CmsStickerAsset,
  type LandingConfigData,
} from '@/lib/api';

type AdminSection = 'dashboard' | 'sessions' | 'payments' | 'packages' | 'storage' | 'cms' | 'kiosk';

const PORTAL_NAV: { id: AdminSection; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'analytics' },
  { id: 'sessions', label: 'Sessions & LDR', icon: 'photo_library' },
  { id: 'payments', label: 'Payments & Harga', icon: 'payments' },
  { id: 'packages', label: 'Paket Event', icon: 'celebration' },
  { id: 'storage', label: 'Storage (15 Hari)', icon: 'cloud_done' },
  { id: 'cms', label: 'CMS Konten', icon: 'dashboard_customize' },
  { id: 'kiosk', label: 'Kiosk (Menyusul)', icon: 'storefront' },
];

export default function AdminPortalPage() {
  const { framesCatalog, refreshFrames } = useStudio();
  const [authChecking, setAuthChecking] = useState(true);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loginEmail, setLoginEmail] = useState('admin@cheezu.id');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [adminStats, setAdminStats] = useState<AdminDashboardStats | null>(null);
  const [stickers, setStickers] = useState<CmsStickerAsset[]>([]);
  const [landingConfig, setLandingConfig] = useState<LandingConfigData>(DEFAULT_LANDING_CONFIG);
  const [cleaningUp, setCleaningUp] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const refreshStats = () => {
    void fetchAdminStats().then((s) => {
      if (s) setAdminStats(s);
    });
  };

  useEffect(() => {
    void (async () => {
      const profile = await fetchAdminMe();
      setAdminProfile(profile);
      setAuthChecking(false);
    })();
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!adminProfile) return;
    void fetchCmsStickers().then(setStickers);
    void fetchLandingConfig().then(setLandingConfig);
    void fetchAdminStats().then(setAdminStats);
  }, [adminProfile]);

  const handleManualCleanup = async () => {
    setCleaningUp(true);
    try {
      const report = await triggerRetentionCleanup();
      refreshStats();
      notify(
        `Cleanup selesai: ${report.deletedSessions} sesi, ${report.deletedFiles} file, ${report.deletedLdrRooms} room dihapus.`
      );
    } catch {
      notify('Gagal menjalankan cleanup 15 hari.');
    } finally {
      setCleaningUp(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await adminLogin(loginEmail, loginPassword);
      const profile = await fetchAdminMe();
      setAdminProfile(profile);
      setLoginPassword('');
    } catch (err) {
      setLoginError((err as Error).message || 'Gagal login admin.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setAdminProfile(null);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-warm-cream text-caramel-brown flex items-center justify-center p-gutter-md">
        <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] px-8 py-6 font-label text-label-lg">
          Memeriksa sesi admin Cheezu...
        </div>
      </div>
    );
  }

  if (!adminProfile) {
    return (
      <div className="min-h-screen bg-warm-cream text-caramel-brown flex flex-col items-center justify-center p-gutter-md">
        <div className="w-full max-w-md bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-display text-headline-md text-caramel-brown">cheezu Admin</span>
            <span className="px-3 py-1 rounded-full bg-primary-container border-2 border-caramel-brown font-label text-label-sm">
              Admin Portal
            </span>
          </div>

          <div>
            <h1 className="font-headline text-headline-md text-caramel-brown">
              Login Portal Admin Cheezu
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Kelola dashboard pendapatan, sesi &amp; LDR, storage, harga frame/event/QRIS, serta CMS konten.
            </p>
          </div>

          {loginError && (
            <div className="px-4 py-2.5 rounded-lg bg-error-container text-on-error-container border-2 border-caramel-brown font-label text-label-sm">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Email Admin</span>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@cheezu.id"
                className="px-4 py-2.5 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Password Admin</span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="w-full px-4 py-2.5 pr-11 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Tampilkan atau sembunyikan password"
                  className="absolute right-3 text-on-surface-variant hover:text-caramel-brown"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loggingIn}
              className="cheezu-press min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container font-label text-label-lg disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                lock_open
              </span>
              <span>{loggingIn ? 'Memverifikasi...' : 'Masuk ke Admin Portal'}</span>
            </button>
          </form>

          <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-body-sm">
            <Link href="/" className="font-label text-label-md underline">
              Kembali ke Beranda
            </Link>
            <span className="font-body text-label-sm text-on-surface-variant">
              Config via `ADMIN_EMAIL` / `ADMIN_PASSWORD`
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Top Portal Header */}
      <header className="w-full bg-warm-cream border-b-2 border-outline-variant sticky top-0 z-30">
        <div className="max-w-[1380px] mx-auto px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi admin"
              aria-expanded={mobileNavOpen}
              aria-controls="admin-mobile-drawer"
              className="lg:hidden cheezu-press shrink-0 w-10 h-10 inline-flex items-center justify-center rounded-xl bg-butter-white border-2 border-caramel-brown text-caramel-brown"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                menu
              </span>
            </button>
            <Link
              href="/"
              className="hidden sm:inline-flex cheezu-press shrink-0 items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-surface-container font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Studio</span>
            </Link>
            <div className="min-w-0 flex flex-col">
              <span className="font-display text-title-lg sm:text-headline-md text-caramel-brown truncate">
                cheezu Admin
              </span>
              <span className="lg:hidden font-label text-[11px] text-on-surface-variant truncate">
                {PORTAL_NAV.find((item) => item.id === section)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-secondary-container border border-caramel-brown font-label text-[11px]">
              {adminProfile.email} · {adminProfile.storageProvider.toUpperCase()}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="cheezu-press min-h-[38px] inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full bg-butter-white border-2 border-caramel-brown hover:bg-error-container font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                logout
              </span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Sidebar for Admin Portal */}
      {mobileNavOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi Admin Portal"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex justify-start"
        >
          <aside
            id="admin-mobile-drawer"
            onClick={(e) => e.stopPropagation()}
            className="cheezu-drawer-left w-72 max-w-[85vw] h-full bg-butter-white border-r-2 border-caramel-brown shadow-[6px_0_0_#4A3B32] p-gutter-md flex flex-col justify-between overflow-y-auto"
          >
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between pb-3 border-b-2 border-outline-variant/60">
                <div className="flex flex-col min-w-0">
                  <span className="font-display text-title-lg text-caramel-brown">cheezu Admin</span>
                  <span className="font-label text-[11px] text-on-surface-variant truncate">
                    {adminProfile.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup menu admin"
                  className="cheezu-press shrink-0 w-9 h-9 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              <nav aria-label="Menu portal mobile" className="flex flex-col gap-1.5">
                {PORTAL_NAV.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`cheezu-press w-full inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-2 text-left font-label text-label-md ${
                        active
                          ? 'bg-cheddar-yellow text-on-primary border-caramel-brown shadow-[0_3px_0_#4A3B32]'
                          : 'bg-warm-cream/60 text-caramel-brown border-transparent hover:border-caramel-brown/50 hover:bg-warm-cream'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-gutter-md border-t border-outline-variant/60 flex flex-col gap-2">
              <Link
                href="/"
                onClick={() => setMobileNavOpen(false)}
                className="cheezu-press w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Kembali ke Studio</span>
              </Link>
              <span className="text-center font-label text-[11px] text-on-surface-variant">
                Storage: {adminProfile.storageProvider.toUpperCase()}
              </span>
            </div>
          </aside>
        </div>
      )}

      {/* Main Portal Body: Left Sidebar + Right Content */}
      <div className="flex-1 max-w-[1380px] w-full mx-auto px-page-margin py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        <aside
          aria-label="Menu Admin Portal"
          className="hidden lg:flex lg:col-span-3 flex-col gap-1.5 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-md sticky top-20"
        >
          <span className="px-3 pb-1 font-label text-label-sm text-on-surface-variant">
            NAVIGASI PORTAL
          </span>
          {PORTAL_NAV.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(item.id)}
                className={`cheezu-press w-full inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-2 text-left font-label text-label-md ${
                  active
                    ? 'bg-cheddar-yellow text-on-primary border-caramel-brown shadow-[0_3px_0_#4A3B32]'
                    : 'bg-warm-cream/60 text-caramel-brown border-transparent hover:border-caramel-brown/50 hover:bg-warm-cream'
                }`}
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        <main className="lg:col-span-9 min-w-0">
          {section === 'dashboard' && (
            <AdminDashboardPanel
              stats={adminStats}
              cleaningUp={cleaningUp}
              onTriggerCleanup={() => void handleManualCleanup()}
              onNavigate={setSection}
            />
          )}

          {section === 'sessions' && (
            <AdminSessionsPanel notify={notify} onMutated={refreshStats} />
          )}

          {section === 'payments' && (
            <AdminPaymentsPanel notify={notify} onMutated={refreshStats} />
          )}

          {section === 'packages' && (
            <AdminPackagesPanel notify={notify} onMutated={refreshStats} />
          )}

          {section === 'storage' && (
            <AdminStoragePanel
              cleaningUp={cleaningUp}
              onTriggerCleanup={() => void handleManualCleanup()}
              notify={notify}
              onMutated={refreshStats}
            />
          )}

          {section === 'cms' && (
            <AdminCmsPanel
              storageProvider={adminProfile.storageProvider}
              framesCatalog={framesCatalog}
              refreshFrames={refreshFrames}
              stickers={stickers}
              setStickers={setStickers}
              landingConfig={landingConfig}
              setLandingConfig={setLandingConfig}
              notify={notify}
              onMutated={refreshStats}
            />
          )}

          {section === 'kiosk' && (
            <AdminKioskPanel onOpenPricing={() => setSection('packages')} />
          )}
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="cheezu-toast pointer-events-auto px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-md"
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
