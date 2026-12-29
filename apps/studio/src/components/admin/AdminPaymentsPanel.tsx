'use client';

import React, { useEffect, useState } from 'react';
import { formatCurrencyIdr } from '@cheezu/image-engine';
import { RupiahInput } from '@/components/admin/RupiahInput';
import {
  confirmAdminDemoTransaction,
  DEFAULT_PRICING_CONFIG,
  fetchAdminTransactions,
  fetchPricingConfig,
  updatePricingConfig,
  type AdminTransactionItem,
  type PricingConfigData,
} from '@/lib/api';

export function AdminPaymentsPanel({
  notify,
  onMutated,
}: {
  notify: (msg: string) => void;
  onMutated: () => void;
}) {
  const [pricing, setPricing] = useState<PricingConfigData>(DEFAULT_PRICING_CONFIG);
  const [savingPricing, setSavingPricing] = useState(false);

  const [loadingTx, setLoadingTx] = useState(true);
  const [transactions, setTransactions] = useState<AdminTransactionItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchOrder, setSearchOrder] = useState('');

  const loadAll = async () => {
    setLoadingTx(true);
    try {
      const [priceCfg, txList] = await Promise.all([
        fetchPricingConfig(),
        fetchAdminTransactions(),
      ]);
      setPricing(priceCfg);
      setTransactions(txList);
    } catch {
      notify('Gagal memuat data transaksi dan pengaturan harga.');
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    try {
      const latest = await fetchPricingConfig();
      const saved = await updatePricingConfig({
        ...latest,
        watermarkRemovalPrice: pricing.watermarkRemovalPrice,
        arLivePhotoPrice: pricing.arLivePhotoPrice,
        arUpsellModalEnabled: pricing.arUpsellModalEnabled !== false,
        kioskSessionPrice: pricing.kioskSessionPrice,
        extraPrintPrice: pricing.extraPrintPrice,
      });
      setPricing(saved);
      notify('Tarif QRIS layanan berhasil diperbarui.');
    } catch (err) {
      notify((err as Error).message || 'Gagal menyimpan pengaturan harga.');
    } finally {
      setSavingPricing(false);
    }
  };

  const handleConfirmDemo = async (orderId: string) => {
    try {
      const updated = await confirmAdminDemoTransaction(orderId);
      setTransactions((prev) =>
        prev.map((tx) => (tx.orderId === orderId ? updated : tx))
      );
      onMutated();
      notify(`Transaksi ${orderId} dikonfirmasi lunas.`);
    } catch (err) {
      notify((err as Error).message || 'Konfirmasi gagal.');
    }
  };

  const filteredTx = transactions.filter((tx) => {
    if (statusFilter !== 'ALL' && tx.paymentStatus !== statusFilter) return false;
    if (searchOrder.trim()) {
      return tx.orderId.toLowerCase().includes(searchOrder.trim().toLowerCase());
    }
    return true;
  });

  const handleExportCsv = () => {
    const header = 'OrderID,SessionID,Purpose,AmountIDR,Status,PaidAt,CreatedAt\n';
    const rows = filteredTx
      .map(
        (t) =>
          `${t.orderId},${t.sessionId},${t.purpose},${t.amount},${t.paymentStatus},${t.paidAt ?? ''},${t.createdAt}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cheezu-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Dynamic QRIS Pricing Form */}
      <form
        onSubmit={handleSavePricing}
        className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Manajemen Tarif QRIS Studio &amp; Kiosk
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Mengatur tarif dinamis QRIS Studio Online (di luar harga masing-masing frame). Daftar paket sewa acara dikelola di menu Paket Event.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingPricing}
            className="cheezu-press min-h-[42px] px-5 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-md disabled:opacity-60"
          >
            {savingPricing ? 'Menyimpan...' : 'Simpan Pengaturan Harga'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Hapus Watermark (QRIS)</span>
            <RupiahInput
              ariaLabel="Harga Hapus Watermark QRIS"
              value={pricing.watermarkRemovalPrice}
              onChange={(val) => setPricing((p) => ({ ...p, watermarkRemovalPrice: val }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm">AR Live Photo (Tahap 2)</span>
            <RupiahInput
              ariaLabel="Harga AR Live Photo"
              value={pricing.arLivePhotoPrice}
              onChange={(val) => setPricing((p) => ({ ...p, arLivePhotoPrice: val }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Sesi Kiosk Fisik (Tahap 2)</span>
            <RupiahInput
              ariaLabel="Harga Sesi Kiosk Fisik"
              value={pricing.kioskSessionPrice}
              onChange={(val) => setPricing((p) => ({ ...p, kioskSessionPrice: val }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Cetak Tambahan (Tahap 2)</span>
            <RupiahInput
              ariaLabel="Harga Cetak Tambahan"
              value={pricing.extraPrintPrice}
              onChange={(val) => setPricing((p) => ({ ...p, extraPrintPrice: val }))}
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 pt-1 border-t border-outline-variant cursor-pointer font-label text-label-md text-caramel-brown">
          <input
            type="checkbox"
            checked={pricing.arUpsellModalEnabled !== false}
            onChange={(e) =>
              setPricing((p) => ({ ...p, arUpsellModalEnabled: e.target.checked }))
            }
            className="w-4 h-4 rounded border-caramel-brown"
          />
          <span>
            Tampilkan pop-up promosi <strong>Video AR</strong> sebelum pengguna mengunduh/share foto di halaman hasil
          </span>
        </label>
      </form>

      {/* Transactions Ledger */}
      <section className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md text-caramel-brown">
            Riwayat Transaksi QRIS ({filteredTx.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Cari Order ID"
              value={searchOrder}
              onChange={(e) => setSearchOrder(e.target.value)}
              placeholder="Cari Order ID..."
              className="px-3 py-1.5 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-sm"
            />
            <select
              aria-label="Filter status pembayaran"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-warm-cream border-2 border-caramel-brown font-label text-label-sm"
            >
              <option value="ALL">Semua Status</option>
              <option value="SETTLEMENT">SETTLEMENT</option>
              <option value="PENDING">PENDING</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <button
              type="button"
              disabled={filteredTx.length === 0}
              onClick={handleExportCsv}
              className="cheezu-press px-3.5 py-1.5 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm hover:bg-primary-container disabled:opacity-40"
            >
              Export CSV
            </button>
          </div>
        </div>

        {loadingTx ? (
          <p className="font-body text-body-sm text-on-surface-variant py-6 text-center">
            Memuat transaksi...
          </p>
        ) : filteredTx.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant py-6 text-center border border-dashed border-caramel-brown rounded-lg">
            Belum ada transaksi QRIS yang cocok dengan filter ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="border-b-2 border-outline-variant font-label text-label-sm text-on-surface-variant">
                  <th className="py-2 pr-3">Order ID</th>
                  <th className="py-2 pr-3">Tujuan</th>
                  <th className="py-2 pr-3">Nominal</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Waktu</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredTx.map((tx) => (
                  <tr key={tx.orderId}>
                    <td className="py-2.5 pr-3 font-label text-label-sm">{tx.orderId}</td>
                    <td className="py-2.5 pr-3">{tx.purpose}</td>
                    <td className="py-2.5 pr-3 tabular-nums font-label">{formatCurrencyIdr(tx.amount)}</td>
                    <td className="py-2.5 pr-3">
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
                    <td className="py-2.5 pr-3 tabular-nums text-on-surface-variant">
                      {new Date(tx.createdAt).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 text-right">
                      {tx.paymentStatus === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => void handleConfirmDemo(tx.orderId)}
                          className="cheezu-press px-2.5 py-1 rounded-full bg-cheddar-yellow text-on-primary border border-caramel-brown font-label text-[11px]"
                        >
                          Konfirmasi Lunas
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
