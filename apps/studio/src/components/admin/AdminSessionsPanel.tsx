'use client';

import React, { useEffect, useState } from 'react';
import {
  deleteAdminLdrRoom,
  deleteAdminSession,
  fetchAdminSessions,
  type AdminLdrRoomItem,
  type AdminSessionItem,
} from '@/lib/api';

export function AdminSessionsPanel({
  notify,
  onMutated,
}: {
  notify: (msg: string) => void;
  onMutated: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<AdminSessionItem[]>([]);
  const [ldrRooms, setLdrRooms] = useState<AdminLdrRoomItem[]>([]);
  const [search, setSearch] = useState('');
  const [previewSession, setPreviewSession] = useState<AdminSessionItem | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminSessions();
      setSessions(data.sessions);
      setLdrRooms(data.ldrRooms);
    } catch {
      notify('Gagal memuat daftar sesi dan LDR room.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!previewSession) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewSession(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewSession]);

  const handleDeleteSession = async (id: string) => {
    try {
      await deleteAdminSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      onMutated();
      notify('Sesi dan file fotonya berhasil dihapus.');
    } catch {
      notify('Gagal menghapus sesi.');
    }
  };

  const handleDeleteRoom = async (code: string) => {
    try {
      await deleteAdminLdrRoom(code);
      setLdrRooms((prev) => prev.filter((r) => r.code !== code));
      onMutated();
      notify(`Room LDR ${code} ditutup.`);
    } catch {
      notify('Gagal menutup room LDR.');
    }
  };

  const q = search.trim().toLowerCase();
  const filteredSessions = q
    ? sessions.filter(
        (s) =>
          s.id.toLowerCase().includes(q) ||
          (s.frameId ?? '').toLowerCase().includes(q) ||
          s.layoutType.toLowerCase().includes(q) ||
          (s.deviceInfo?.label ?? '').toLowerCase().includes(q)
      )
    : sessions;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Photo Sessions */}
      <section className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-caramel-brown">
              Daftar Sesi Foto ({filteredSessions.length})
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Seluruh sesi otomatis kedaluwarsa dalam 15 hari untuk menjaga privasi dan kapasitas storage.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="search"
              aria-label="Cari ID sesi atau frame"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID / frame..."
              className="px-3.5 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-sm"
            />
            <button
              type="button"
              onClick={() => void load()}
              className="cheezu-press px-4 py-2 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-sm hover:bg-primary-container"
            >
              Muat Ulang
            </button>
          </div>
        </div>

        {loading ? (
          <p className="font-body text-body-sm text-on-surface-variant py-6 text-center">
            Memuat data sesi...
          </p>
        ) : filteredSessions.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant py-6 text-center border border-dashed border-caramel-brown rounded-lg">
            Belum ada sesi foto aktif yang cocok.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="border-b-2 border-outline-variant font-label text-label-sm text-on-surface-variant">
                  <th className="py-2 pr-3">ID Sesi</th>
                  <th className="py-2 pr-3">Perangkat</th>
                  <th className="py-2 pr-3">Frame / Layout</th>
                  <th className="py-2 pr-3">Foto</th>
                  <th className="py-2 pr-3">Watermark</th>
                  <th className="py-2 pr-3">Kedaluwarsa</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredSessions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-label text-label-sm tabular-nums">
                      {s.id.slice(0, 12)}...
                    </td>
                    <td className="py-2.5 pr-3">
                      {s.deviceInfo ? (
                        <div className="flex items-center gap-1.5">
                          <span
                            className="material-symbols-outlined text-[16px] text-caramel-brown shrink-0"
                            aria-hidden="true"
                          >
                            {s.deviceInfo.deviceType === 'Mobile'
                              ? 'smartphone'
                              : s.deviceInfo.deviceType === 'Tablet'
                                ? 'tablet'
                                : 'computer'}
                          </span>
                          <div className="min-w-0">
                            <span className="font-label text-[11px] text-caramel-brown block truncate max-w-[180px]">
                              {s.deviceInfo.label}
                            </span>
                            {s.deviceInfo.screen && (
                              <span className="font-body text-[10px] text-on-surface-variant tabular-nums">
                                {s.deviceInfo.screen}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="font-body text-[11px] text-on-surface-variant">
                          Belum tercatat
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {s.frameId ?? '-'} ({s.layoutType})
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{s.photoAssets.length} aset</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full border border-caramel-brown font-label text-[11px] ${
                          s.watermarkFree
                            ? 'bg-matcha-green text-on-secondary'
                            : 'bg-warm-cream text-caramel-brown'
                        }`}
                      >
                        {s.watermarkFree ? 'Bebas Watermark' : 'Gratis'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-on-surface-variant">
                      {new Date(s.expiresAt).toLocaleDateString('id-ID')}
                    </td>
                    <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      {s.photoAssets.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewSession(s)}
                            className="cheezu-press px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container border border-caramel-brown font-label text-[11px]"
                          >
                            Lihat Foto
                          </button>
                          <a
                            href={`/result?session=${encodeURIComponent(s.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cheezu-press inline-block px-2.5 py-1 rounded-full bg-butter-white text-caramel-brown border border-caramel-brown font-label text-[11px]"
                          >
                            Link Galeri
                          </a>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteSession(s.id)}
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
      </section>

      {/* Active LDR Rooms */}
      <section className="bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-caramel-brown">
          Ruang Foto Jarak Jauh / LDR Room ({ldrRooms.length})
        </h2>

        {ldrRooms.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant py-4 text-center border border-dashed border-caramel-brown rounded-lg">
            Belum ada LDR Room aktif saat ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {ldrRooms.map((room) => (
              <div
                key={room.code}
                className="bg-warm-cream border-2 border-caramel-brown rounded-xl p-gutter-md flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-sm">{room.code}</span>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container border border-caramel-brown font-label text-[11px]">
                      {room.status}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {room.hostLabel} &amp; {room.guestLabel ?? 'Menunggu teman'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteRoom(room.code)}
                  className="cheezu-press px-2.5 py-1 rounded-full bg-error-container text-on-error-container border border-caramel-brown font-label text-[11px] shrink-0"
                >
                  Tutup
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Photo Preview Modal */}
      {previewSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-preview-title"
          onClick={() => setPreviewSession(null)}
          className="cheezu-modal-backdrop fixed inset-0 z-50 bg-caramel-brown/50 flex items-center justify-center p-gutter-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cheezu-modal-panel w-full max-w-2xl bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_6px_0_#4A3B32] p-gutter-lg flex flex-col gap-gutter-md max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 id="session-preview-title" className="font-headline text-headline-md">
                Aset Foto Sesi {previewSession.id.slice(0, 10)}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewSession(null)}
                aria-label="Tutup pratinjau foto"
                className="w-8 h-8 rounded-full bg-warm-cream border-2 border-caramel-brown flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
              {previewSession.photoAssets.map((a) => (
                <a
                  key={a.id}
                  href={a.composedUrl ?? a.rawUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-warm-cream border-2 border-caramel-brown rounded-lg overflow-hidden p-1 flex flex-col gap-1"
                >
                  <img
                    src={a.composedUrl ?? a.rawUrl}
                    alt={`Aset slot ${a.slotIndex + 1}`}
                    className="w-full aspect-[4/3] object-cover rounded-sm"
                  />
                  <span className="font-label text-[11px] text-center">
                    {a.composedUrl ? 'Strip Jadi' : `Slot #${a.slotIndex + 1}`}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
