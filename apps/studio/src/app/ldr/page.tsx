'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { generateLdrRoomCode } from '@cheezu/webrtc-sync';
import { StudioStatusBadge } from '@cheezu/ui-kit';
import { createBackendLdrRoom } from '@/lib/api';

export default function LdrEntryPage() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreateRoom = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const created = await createBackendLdrRoom();
      const code = created?.code ?? generateLdrRoomCode();
      router.push(`/ldr/${code}`);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase() || 'CZ-4F8K';
    router.push(`/ldr/${cleaned}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      <header className="w-full max-w-[1160px] mx-auto px-page-margin py-gutter-lg flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#E6D8C5] hover:bg-surface-container font-label text-label-md"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Kembali</span>
        </Link>
        <StudioStatusBadge variant="matcha" label="WebRTC P2P Ready" />
      </header>

      <main className="flex-1 max-w-[720px] w-full mx-auto px-page-margin py-gutter-lg flex flex-col items-center justify-center gap-gutter-lg">
        <div className="w-full bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-xl flex flex-col items-center text-center gap-gutter-lg">
          <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown font-label text-label-md">
            <span className="material-symbols-outlined text-[16px]">favorite</span>
            <span>Realtime LDR Room</span>
          </span>

          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-display text-display-md-mobile sm:text-display-md text-caramel-brown">
              Foto Bareng dari Dua Lokasi Berbeda
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant">
              Buat ruang, bagikan kode ke pasangan atau temanmu, dan foto bersama dengan hitung mundur tersinkron.
            </p>
          </div>

          <button
            type="button"
            disabled={creating}
            onClick={handleCreateRoom}
            className="w-full max-w-sm min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 transition-all duration-shutter-press ease-shutter-press"
          >
            <span className="material-symbols-outlined text-[20px]">add_circle</span>
            <span className="font-label text-label-lg">
              {creating ? 'Membuat Room...' : 'Buat LDR Room Baru'}
            </span>
          </button>

          <div className="w-full max-w-sm flex items-center gap-3">
            <div className="flex-1 border-t-2 border-dashed border-outline-variant" />
            <span className="font-label text-label-sm text-on-surface-variant">ATAU GABUNG KODE</span>
            <div className="flex-1 border-t-2 border-dashed border-outline-variant" />
          </div>

          <form onSubmit={handleJoinRoom} className="w-full max-w-sm flex items-center gap-gutter-sm">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Contoh: CZ-4F8K"
              className="flex-1 px-4 py-2.5 rounded-full bg-warm-cream border-2 border-caramel-brown font-label text-label-lg text-caramel-brown placeholder:text-muted-cocoa focus:outline-none focus:ring-2 focus:ring-cheddar-yellow"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:translate-y-[3px] font-label text-label-lg"
            >
              Masuk
            </button>
          </form>

          <Link
            href="/ldr/CZ-4F8K"
            className="font-label text-label-md text-on-surface-variant underline hover:text-caramel-brown"
          >
            Coba langsung demo room CZ-4F8K →
          </Link>
        </div>
      </main>
    </div>
  );
}
