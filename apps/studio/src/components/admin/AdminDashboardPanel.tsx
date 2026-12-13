'use client';

import React from 'react';
import { formatCurrencyIdr } from '@cheezu/image-engine';
import type { AdminDashboardStats } from '@/lib/api';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminDashboardPanel({
  stats,
  cleaningUp,
  onTriggerCleanup,
  onNavigate,
}: {
  stats: AdminDashboardStats | null;
  cleaningUp: boolean;
  onTriggerCleanup: () => void;
  onNavigate: (tab: 'sessions' | 'payments' | 'storage' | 'cms' | 'kiosk') => void;
}) {
  if (!stats) {
    return (
      <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-xl text-center font-label text-label-md text-on-surface-variant">
        Memuat ringkasan analitik Cheezu Studio...
      </div>
    );
  }

  const revenueByPurpose = stats.revenueByPurpose ?? {};
  const recentTransactions = stats.recentTransactions ?? [];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* KPI Overview */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <div className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Total Pendapatan QRIS</span>
          <span className="font-display text-headline-md text-caramel-brown tabular-nums">
            {formatCurrencyIdr(stats.totalRevenueIdr)}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {stats.settledTransactions} lunas · {stats.pendingTransactions ?? 0} pending
          </span>
        </div>

        <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Sesi Aktif (&lt;15 Hari)</span>
          <span className="font-display text-headline-md text-caramel-brown tabular-nums">
            {stats.activeSessions}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {stats.activeLdrRooms ?? 0} LDR Room · {stats.totalSessions ?? stats.activeSessions} total sesi
          </span>
        </div>

        <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Aset Storage</span>
          <span className="font-display text-headline-md text-caramel-brown tabular-nums">
            {stats.storageObjectCount ?? 0} file
          </span>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Total {formatBytes(stats.storageTotalBytes ?? 0)} ({stats.storageProvider.toUpperCase()})
          </span>
        </div>

        <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Katalog CMS Aktif</span>
          <span className="font-display text-headline-md text-caramel-brown tabular-nums">
            {stats.activeFrames} frame
          </span>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {stats.activeStickers} stiker custom aktif
          </span>
        </div>
      </section>

      {/* Breakdown + System Health */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <div className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Rincian Pendapatan &amp; Transaksi Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="cheezu-press px-3.5 py-1.5 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm hover:bg-primary-container"
            >
              Kelola Payment
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
            {[
              { key: 'FRAME_PREMIUM', label: 'Frame Premium' },
              { key: 'WATERMARK_REMOVAL', label: 'Hapus Watermark' },
              { key: 'KIOSK_SESSION', label: 'Kiosk / Event' },
            ].map((item) => (
              <div
                key={item.key}
                className="bg-warm-cream border border-caramel-brown rounded-lg p-gutter-sm flex flex-col gap-0.5"
              >
                <span className="font-label text-label-sm text-on-surface-variant">{item.label}</span>
                <span className="font-title text-title-md text-caramel-brown tabular-nums">
                  {formatCurrencyIdr(revenueByPurpose[item.key] ?? 0)}
                </span>
              </div>
            ))}
          </div>

          {recentTransactions.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-variant py-4 text-center border border-dashed border-caramel-brown rounded-lg">
              Belum ada transaksi QRIS tercatat pada sesi server ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-body-sm">
                <thead>
                  <tr className="border-b-2 border-outline-variant font-label text-label-sm text-on-surface-variant">
                    <th className="py-2 pr-3">Order ID</th>
                    <th className="py-2 pr-3">Tujuan</th>
                    <th className="py-2 pr-3">Nominal</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.orderId}>
                      <td className="py-2 pr-3 font-label text-label-sm">{tx.orderId}</td>
                      <td className="py-2 pr-3">{tx.purpose}</td>
                      <td className="py-2 pr-3 tabular-nums font-label">{formatCurrencyIdr(tx.amount)}</td>
                      <td className="py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                            tx.paymentStatus === 'SETTLEMENT'
                              ? 'bg-matcha-green text-on-secondary'
                              : tx.paymentStatus === 'PENDING'
                                ? 'bg-primary-container text-on-primary-container'
                                : 'bg-error-container text-on-error-container'
                          }`}
                        >
                          {tx.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* System Status & Quick Actions */}
        <div className="lg:col-span-5 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Status Infrastruktur
            </h2>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-warm-cream border border-caramel-brown">
                <span className="font-label text-label-sm">Database</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                    stats.databaseMode === 'postgresql'
                      ? 'bg-matcha-green text-on-secondary'
                      : 'bg-primary-container text-on-primary-container'
                  }`}
                >
                  {stats.databaseMode === 'postgresql' ? 'Supabase PostgreSQL' : 'Memory Fallback'}
                </span>
              </div>

              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-warm-cream border border-caramel-brown">
                <span className="font-label text-label-sm">Object Storage</span>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container border border-caramel-brown font-label text-[11px]">
                  {stats.storageProvider === 'supabase'
                    ? 'Supabase Bucket'
                    : stats.storageProvider === 'r2'
                      ? 'Cloudflare R2'
                      : 'Local (.cheezu-storage)'}
                </span>
              </div>

              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-warm-cream border border-caramel-brown">
                <span className="font-label text-label-sm">Gateway QRIS</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                    stats.midtransConfigured
                      ? 'bg-matcha-green text-on-secondary'
                      : 'bg-primary-container text-on-primary-container'
                  }`}
                >
                  {stats.midtransConfigured ? 'Midtrans Aktif' : 'Mode Demo Lokal'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
            <button
              type="button"
              disabled={cleaningUp}
              onClick={onTriggerCleanup}
              className="cheezu-press w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                cleaning_services
              </span>
              <span>{cleaningUp ? 'Membersihkan...' : 'Jalankan Cleanup >15 Hari'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('sessions')}
                className="cheezu-press py-2 px-3 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm hover:bg-surface-container"
              >
                Kelola Session
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cms')}
                className="cheezu-press py-2 px-3 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm hover:bg-surface-container"
              >
                Buka CMS Konten
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
