'use client';

import React, { useEffect, useState } from 'react';
import {
  deleteAdminStorageKey,
  fetchAdminStorage,
  type AdminStorageItem,
} from '@/lib/api';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminStoragePanel({
  cleaningUp,
  onTriggerCleanup,
  notify,
  onMutated,
}: {
  cleaningUp: boolean;
  onTriggerCleanup: () => void;
  notify: (msg: string) => void;
  onMutated: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<'supabase' | 'r2' | 'local'>('local');
  const [totalBytes, setTotalBytes] = useState(0);
  const [items, setItems] = useState<AdminStorageItem[]>([]);
  const [filterCat, setFilterCat] = useState<'all' | 'session' | 'frame' | 'sticker' | 'orphan'>('all');

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminStorage();
      setProvider(data.provider);
      setTotalBytes(data.totalBytes);
      setItems(data.items);
    } catch {
      notify('Gagal memuat isi object storage.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDeleteKey = async (key: string) => {
    try {
      await deleteAdminStorageKey(key);
      setItems((prev) => prev.filter((i) => i.key !== key));
      onMutated();
      notify(`File ${key} berhasil dihapus.`);
    } catch {
      notify('Gagal menghapus file dari storage.');
    }
  };

  const visible = items.filter((i) => {
    if (filterCat === 'orphan') return i.orphan;
    if (filterCat === 'all') return true;
    return i.category === filterCat;
  });

  return (
    <div className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-md text-caramel-brown">
            Kelola Object Storage ({items.length} file · {formatBytes(totalBytes)})
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Provider aktif: {provider.toUpperCase()}. File sesi &gt;15 hari dan aset tak bertuan (orphan) dapat dibersihkan di sini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="cheezu-press px-3.5 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm hover:bg-primary-container"
          >
            Muat Ulang
          </button>
          <button
            type="button"
            disabled={cleaningUp}
            onClick={onTriggerCleanup}
            className="cheezu-press px-4 py-2 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_3px_0_#4A3B32] font-label text-label-sm disabled:opacity-50"
          >
            {cleaningUp ? 'Membersihkan...' : 'Cleanup >15 Hari'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: `Semua (${items.length})` },
            { id: 'session', label: 'Foto Sesi' },
            { id: 'frame', label: 'Frame Canva' },
            { id: 'sticker', label: 'Stiker' },
            { id: 'orphan', label: 'Orphan' },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`cheezu-press px-3 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
              filterCat === c.id ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="font-body text-body-sm text-on-surface-variant py-6 text-center">
          Memindai daftar objek storage...
        </p>
      ) : visible.length === 0 ? (
        <p className="font-body text-body-sm text-on-surface-variant py-6 text-center border border-dashed border-caramel-brown rounded-lg">
          Tidak ada file pada kategori ini.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-body-sm">
            <thead>
              <tr className="border-b-2 border-outline-variant font-label text-label-sm text-on-surface-variant">
                <th className="py-2 pr-3">Object Key</th>
                <th className="py-2 pr-3">Kategori</th>
                <th className="py-2 pr-3">Ukuran</th>
                <th className="py-2 pr-3">Diperbarui</th>
                <th className="py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {visible.map((obj) => (
                <tr key={obj.key}>
                  <td className="py-2.5 pr-3 font-label text-label-sm max-w-[280px] truncate">
                    {obj.key}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                        obj.orphan
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-warm-cream text-caramel-brown'
                      }`}
                    >
                      {obj.orphan ? `${obj.category} (orphan)` : obj.category}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">{formatBytes(obj.sizeBytes)}</td>
                  <td className="py-2.5 pr-3 tabular-nums text-on-surface-variant">
                    {new Date(obj.updatedAt).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                    {obj.url.startsWith('/') || obj.url.startsWith('http') ? (
                      <a
                        href={obj.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-full bg-warm-cream border border-caramel-brown font-label text-[11px]"
                      >
                        Buka
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleDeleteKey(obj.key)}
                      className="cheezu-press px-2.5 py-1 rounded-full bg-error-container text-on-error-container border border-caramel-brown font-label text-[11px]"
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
