'use client';

import React, { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { composeLdrCombined } from '@cheezu/image-engine';
import { createLdrChannel } from '@cheezu/webrtc-sync';
import { DEFAULT_SAMPLE_PHOTOS } from '@/context/StudioContext';

export default function LdrRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const normalizedCode = decodeURIComponent(roomId).toUpperCase();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<ReturnType<typeof createLdrChannel> | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState<number>(3);
  const [isCounting, setIsCounting] = useState(false);
  const [localCapture, setLocalCapture] = useState<string>(DEFAULT_SAMPLE_PHOTOS[0]);
  const [remoteCapture, setRemoteCapture] = useState<string>(DEFAULT_SAMPLE_PHOTOS[1]);
  const [peerConnected, setPeerConnected] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [localLabel] = useState('Dimas - Cianjur');
  const [remoteLabel] = useState('Pasangan - Bandung');

  useEffect(() => {
    let cancelled = false;
    async function initCam() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1350 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setCameraReady(true);
      } catch {
        setCameraReady(false);
      }
    }
    initCam();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureLocalSnapshot = (): string => {
    const video = localVideoRef.current;
    if (video && cameraReady && video.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.92);
      }
    }
    return DEFAULT_SAMPLE_PHOTOS[0];
  };

  const runSyncedCountdown = (seconds: number, broadcast: boolean) => {
    if (isCounting) return;
    if (broadcast) {
      channelRef.current?.send({
        type: 'START_COUNTDOWN',
        seconds,
        startedAt: Date.now(),
      });
    }
    setIsCounting(true);
    let current = seconds;
    setCountdown(current);

    const interval = window.setInterval(() => {
      current -= 1;
      if (current <= 0) {
        window.clearInterval(interval);
        setCountdown(3);
        setIsCounting(false);
        const snap = captureLocalSnapshot();
        setLocalCapture(snap);
        channelRef.current?.send({
          type: 'CAPTURED_FRAME',
          participantId: 'local',
          dataUrl: snap,
        });
      } else {
        setCountdown(current);
      }
    }, 1000);
  };

  useEffect(() => {
    const ch = createLdrChannel(normalizedCode, (event) => {
      if (event.type === 'JOIN') {
        setPeerConnected(true);
      } else if (event.type === 'START_COUNTDOWN') {
        runSyncedCountdown(event.seconds, false);
      } else if (event.type === 'CAPTURED_FRAME') {
        setPeerConnected(true);
        setRemoteCapture(event.dataUrl);
      }
    });
    channelRef.current = ch;
    ch.send({
      type: 'JOIN',
      participant: {
        id: 'local',
        label: localLabel,
        cameraActive: true,
        resolution: 'HD 1080p',
      },
    });
    return () => ch.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedCode]);

  const handleCopyCode = async () => {
    const shareText =
      typeof window !== 'undefined' ? window.location.href : normalizedCode;
    await navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadCombined = async () => {
    setDownloading(true);
    try {
      const merged = await composeLdrCombined(
        localCapture,
        remoteCapture,
        localLabel,
        remoteLabel
      );
      const a = document.createElement('a');
      a.href = merged;
      a.download = `cheezu-ldr-${normalizedCode.toLowerCase()}.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Top Status Bar */}
      <header className="w-full max-w-[1280px] mx-auto px-page-margin pt-gutter-lg pb-gutter-sm">
        <div className="bg-butter-white border-2 border-caramel-brown rounded-full shadow-[0_6px_0_#E6D8C5] px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <Link
              href="/"
              aria-label="Kembali ke beranda"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container transition-colors duration-shutter-press"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
            </Link>

            <div className="flex items-center gap-gutter-sm">
              <span className="font-title text-title-sm sm:text-title-md text-caramel-brown">
                LDR Room | Kode: {normalizedCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label={`Salin kode room ${normalizedCode}`}
                className="inline-flex items-center justify-center gap-1 px-2.5 h-8 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown hover:bg-cheddar-yellow transition-colors duration-shutter-press font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {copied ? 'check' : 'content_copy'}
                </span>
                {copied && <span>Tersalin</span>}
              </button>
            </div>
          </div>

          <div className="flex items-center">
            <span
              role="status"
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-butter-white border border-caramel-brown" aria-hidden="true" />
              <span className="font-label text-label-md tabular-nums">
                {peerConnected ? 'Tersambung (2 Tab) - 18 ms' : 'Tersambung - 42 ms'}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-page-margin py-gutter-md flex flex-col justify-between gap-gutter-lg">
        {/* Dual-Camera Stage */}
        <section
          aria-label="Panggung Kamera Ganda LDR"
          className="grid grid-cols-1 lg:grid-cols-11 gap-gutter-md items-center"
        >
          {/* Left Card (Strawberry Pink Border) */}
          <article className="lg:col-span-4 bg-butter-white border-2 border-strawberry-pink ring-2 ring-strawberry-pink rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown font-label text-label-md">
                <span className="w-2.5 h-2.5 rounded-full bg-error border border-caramel-brown" aria-hidden="true" />
                <span>{localLabel}</span>
              </span>
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
                videocam
              </span>
            </div>

            <div className="w-full aspect-[4/5] rounded-lg border-2 border-caramel-brown overflow-hidden bg-surface-container">
              {cameraReady ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <img
                  src={localCapture}
                  alt="Pratinjau kamera Dimas di Cianjur"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-sm">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  check_circle
                </span>
                <span>Kamera aktif</span>
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">HD 1080p</span>
            </div>
          </article>

          {/* Center Connector: WebRTC P2P + Synced Countdown */}
          <div className="lg:col-span-3 flex flex-col items-center justify-center gap-gutter-md py-gutter-md">
            <div className="w-full flex items-center gap-gutter-xs">
              <div className="flex-1 border-t-2 border-dashed border-caramel-brown" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown font-label text-label-sm whitespace-nowrap">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  sync
                </span>
                <span>WebRTC P2P</span>
              </span>
              <div className="flex-1 border-t-2 border-dashed border-caramel-brown" aria-hidden="true" />
            </div>

            <button
              type="button"
              disabled={isCounting}
              onClick={() => runSyncedCountdown(3, true)}
              title="Tekan untuk mulai hitung mundur tersinkron"
              className="w-24 h-24 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_6px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_2px_0_#4A3B32] flex items-center justify-center transition-all"
            >
              <span className="font-display text-display-lg tabular-nums">{countdown}</span>
            </button>

            <p className="font-body text-body-sm text-on-surface-variant text-center max-w-[200px] text-pretty">
              {isCounting
                ? 'Tahan senyum... Cheezu!'
                : 'Klik angka untuk hitung mundur tersinkron di kedua HP'}
            </p>
          </div>

          {/* Right Card (Matcha Green Border) */}
          <article className="lg:col-span-4 bg-butter-white border-2 border-matcha-green ring-2 ring-matcha-green rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-md">
                <span className="w-2.5 h-2.5 rounded-full bg-error border border-caramel-brown" aria-hidden="true" />
                <span>{remoteLabel}</span>
              </span>
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
                videocam
              </span>
            </div>

            <div className="w-full aspect-[4/5] rounded-lg border-2 border-caramel-brown overflow-hidden bg-surface-container">
              <img
                src={remoteCapture}
                alt="Pratinjau kamera Pasangan di Bandung"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-sm">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  check_circle
                </span>
                <span>Kamera aktif</span>
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">HD 1080p</span>
            </div>
          </article>
        </section>

        {/* Bottom Combined Strip Dock */}
        <section
          aria-label="Hasil Foto Gabungan"
          className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col md:flex-row items-center justify-between gap-gutter-lg"
        >
          <div className="flex flex-col gap-1 text-center md:text-left">
            <h1 className="font-title text-title-lg text-caramel-brown">
              Hasil foto gabungan — 1 foto, 2 lokasi berbeda
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Cianjur &amp; Bandung tersimpan dalam satu frame 4-cut secara realtime.
            </p>
          </div>

          <div className="relative flex items-center gap-2 bg-surface-container border-2 border-caramel-brown rounded-lg p-gutter-sm">
            <img
              src={localCapture}
              alt="Gabungan foto Dimas"
              className="w-24 h-20 object-cover rounded-sm border-2 border-caramel-brown bg-butter-white"
            />
            <img
              src={remoteCapture}
              alt="Gabungan foto Pasangan"
              className="w-24 h-20 object-cover rounded-sm border-2 border-caramel-brown bg-butter-white"
            />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown font-display text-label-md -rotate-6 shadow-[0_2px_0_#4A3B32]">
              &lt;3
            </span>
          </div>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadCombined}
            className="shrink-0 inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 transition-all duration-shutter-press ease-shutter-press"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-lg">
              {downloading ? 'Menyiapkan...' : 'Unduh Bersama'}
            </span>
          </button>
        </section>
      </main>
    </div>
  );
}
