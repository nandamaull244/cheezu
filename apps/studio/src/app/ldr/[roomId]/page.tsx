'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { composeLdrCombined, exportInstagramStory } from '@cheezu/image-engine';
import { createLdrChannel, createLdrPeerConnection } from '@cheezu/webrtc-sync';
import { DEFAULT_SAMPLE_PHOTOS } from '@/context/StudioContext';
import { API_BASE } from '@/lib/api';

const LDR_LABEL_KEY = 'cheezu_ldr_label';

export default function LdrRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const normalizedCode = decodeURIComponent(roomId).toUpperCase();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<ReturnType<typeof createLdrChannel> | null>(null);
  const peerIdRef = useRef<string>(`chz-${Math.random().toString(36).slice(2, 9)}`);

  const [cameraReady, setCameraReady] = useState(false);
  const [remoteStreamReady, setRemoteStreamReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState<number>(3);
  const [isCounting, setIsCounting] = useState(false);
  const [localCapture, setLocalCapture] = useState<string>(DEFAULT_SAMPLE_PHOTOS[0]);
  const [remoteCapture, setRemoteCapture] = useState<string>(DEFAULT_SAMPLE_PHOTOS[1]);
  const [peerConnected, setPeerConnected] = useState(false);
  const [webrtcState, setWebrtcState] = useState<string>('waiting');
  const [downloading, setDownloading] = useState<'strip' | 'story' | null>(null);

  const [localLabel, setLocalLabel] = useState('Kamu');
  const [remoteLabel, setRemoteLabel] = useState('Menunggu Teman...');

  const bindLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el;
    if (el && localStreamRef.current) {
      el.srcObject = localStreamRef.current;
      void el.play().catch(() => {});
    }
  }, []);

  const bindRemoteVideo = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el;
    if (el && remoteStreamRef.current) {
      el.srcObject = remoteStreamRef.current;
      void el.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LDR_LABEL_KEY);
      if (saved?.trim()) {
        setLocalLabel(saved.trim());
      }
    }
  }, []);

  const captureLocalSnapshot = useCallback((): string => {
    const video = localVideoRef.current;
    if (video && cameraReady && video.videoWidth > 0) {
      const targetRatio = 4 / 5;
      const w = 640;
      const h = 800;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const videoRatio = vw / vh;
        let cropW = vw;
        let cropH = vh;
        if (videoRatio > targetRatio) {
          cropW = vh * targetRatio;
        } else {
          cropH = vw / targetRatio;
        }
        const sx = (vw - cropW) / 2;
        const sy = (vh - cropH) / 2;
        ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, w, h);
        ctx.restore();
        return canvas.toDataURL('image/jpeg', 0.9);
      }
    }
    return DEFAULT_SAMPLE_PHOTOS[0];
  }, [cameraReady]);

  const runSyncedCountdown = useCallback(
    (seconds: number, broadcast: boolean) => {
      if (isCounting) return;
      if (broadcast) {
        channelRef.current?.send({
          type: 'START_COUNTDOWN',
          senderId: peerIdRef.current,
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
            participantId: peerIdRef.current,
            label: localLabel,
            dataUrl: snap,
          });
        } else {
          setCountdown(current);
        }
      }, 1000);
    },
    [captureLocalSnapshot, isCounting, localLabel]
  );

  // Initialize local camera + cross-device SSE signaling + WebRTC PeerConnection
  useEffect(() => {
    let cancelled = false;
    const myPeerId = peerIdRef.current;

    const ensurePeerConnection = () => {
      if (pcRef.current) return pcRef.current;
      const pc = createLdrPeerConnection({
        localStream: localStreamRef.current,
        onRemoteStream: (stream) => {
          remoteStreamRef.current = stream;
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = stream;
            void remoteVideoRef.current.play().catch(() => {});
          }
          setRemoteStreamReady(true);
          setPeerConnected(true);
        },
        onIceCandidate: (candidate) => {
          channelRef.current?.send({
            type: 'RTC_ICE',
            senderId: myPeerId,
            candidate,
          });
        },
        onConnectionStateChange: (state) => {
          setWebrtcState(state);
          if (state === 'connected') setPeerConnected(true);
        },
      });
      pcRef.current = pc;
      return pc;
    };

    async function boot() {
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 1200 } },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            void localVideoRef.current.play().catch(() => {});
          }
          setCameraReady(true);

          // Add tracks if peer connection already initialized
          if (pcRef.current) {
            const existingSenders = pcRef.current.getSenders();
            for (const track of stream.getTracks()) {
              if (!existingSenders.some((s) => s.track?.id === track.id)) {
                pcRef.current.addTrack(track, stream);
              }
            }
          }
        }
      } catch {
        setCameraReady(false);
      }

      if (cancelled) return;

      const ch = createLdrChannel(
        normalizedCode,
        async (event) => {
          if (event.type === 'JOIN') {
            if (event.participant.id === myPeerId) return;
            setPeerConnected(true);
            setRemoteLabel(event.participant.label || 'Temanmu');

            // Deterministic offer initiation: lexicographically higher peerId initiates
            const pc = ensurePeerConnection();
            if (pc && myPeerId > event.participant.id) {
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                ch.send({ type: 'RTC_OFFER', senderId: myPeerId, sdp: offer });
              } catch {
                // Ignore glare/transient error
              }
            } else {
              // Reply with JOIN so initiator knows we are here too
              ch.send({
                type: 'JOIN',
                participant: {
                  id: myPeerId,
                  label: localLabel,
                  cameraActive: true,
                  resolution: 'HD',
                },
              });
            }
          } else if (event.type === 'RTC_OFFER' && event.senderId !== myPeerId) {
            const pc = ensurePeerConnection();
            if (!pc) return;
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(event.sdp));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              ch.send({ type: 'RTC_ANSWER', senderId: myPeerId, sdp: answer });
            } catch {
              // Ignore signaling race
            }
          } else if (event.type === 'RTC_ANSWER' && event.senderId !== myPeerId) {
            const pc = pcRef.current;
            if (!pc) return;
            try {
              if (pc.signalingState !== 'stable') {
                await pc.setRemoteDescription(new RTCSessionDescription(event.sdp));
              }
            } catch {
              // Ignore
            }
          } else if (event.type === 'RTC_ICE' && event.senderId !== myPeerId) {
            const pc = pcRef.current;
            if (pc) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(event.candidate));
              } catch {
                // Ignore late ICE candidate
              }
            }
          } else if (event.type === 'START_COUNTDOWN') {
            runSyncedCountdown(event.seconds, false);
          } else if (event.type === 'CAPTURED_FRAME' && event.participantId !== myPeerId) {
            setPeerConnected(true);
            setRemoteCapture(event.dataUrl);
            if (event.label) setRemoteLabel(event.label);
          } else if (event.type === 'LEAVE' && event.participantId !== myPeerId) {
            setRemoteStreamReady(false);
            setPeerConnected(false);
          }
        },
        { apiBase: API_BASE, peerId: myPeerId }
      );

      channelRef.current = ch;
      ch.send({
        type: 'JOIN',
        participant: {
          id: myPeerId,
          label: localLabel,
          cameraActive: true,
          resolution: 'HD',
        },
      });
    }

    void boot();

    return () => {
      cancelled = true;
      channelRef.current?.close();
      pcRef.current?.close();
      pcRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedCode]);

  const handleLabelChange = (nextVal: string) => {
    setLocalLabel(nextVal);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LDR_LABEL_KEY, nextVal);
    }
    channelRef.current?.send({
      type: 'JOIN',
      participant: {
        id: peerIdRef.current,
        label: nextVal.trim() || 'Kamu',
        cameraActive: cameraReady,
        resolution: 'HD',
      },
    });
  };

  const handleCopyCode = async () => {
    const shareText =
      typeof window !== 'undefined' ? window.location.href : normalizedCode;
    await navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadCombined = async (format: 'strip' | 'story') => {
    setDownloading(format);
    try {
      const merged = await composeLdrCombined(
        localCapture,
        remoteCapture,
        localLabel.trim() || 'Kamu',
        remoteLabel === 'Menunggu Teman...' ? 'Temanmu' : remoteLabel
      );
      const output = format === 'story' ? await exportInstagramStory(merged) : merged;
      const a = document.createElement('a');
      a.href = output;
      a.download =
        format === 'story'
          ? `cheezu-ldr-${normalizedCode.toLowerCase()}-story.png`
          : `cheezu-ldr-${normalizedCode.toLowerCase()}.png`;
      a.click();
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown">
      {/* Top Status Bar */}
      <header className="w-full max-w-[1280px] mx-auto px-page-margin pt-gutter-lg pb-gutter-sm">
        <div className="bg-butter-white border-2 border-caramel-brown rounded-full shadow-[0_6px_0_#E6D8C5] px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <Link
              href="/ldr"
              aria-label="Kembali ke lobi LDR"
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
                aria-label={`Salin link room ${normalizedCode}`}
                className="inline-flex items-center justify-center gap-1 px-3 h-8 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown hover:bg-cheddar-yellow transition-colors duration-shutter-press font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {copied ? 'check' : 'content_copy'}
                </span>
                <span>{copied ? 'Link Tersalin' : 'Salin Link'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              role="status"
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border-2 border-caramel-brown ${
                peerConnected
                  ? 'bg-matcha-green text-on-secondary'
                  : 'bg-primary-container text-on-primary-container'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-butter-white border border-caramel-brown" aria-hidden="true" />
              <span className="font-label text-label-md tabular-nums">
                {remoteStreamReady || webrtcState === 'connected'
                  ? 'WebRTC P2P Tersambung'
                  : peerConnected
                    ? 'Teman Bergabung (Sinkronisasi Aktif)'
                    : 'Menunggu Teman Masuk...'}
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
          {/* Left Card (Local User) */}
          <article className="lg:col-span-4 bg-butter-white border-2 border-strawberry-pink ring-2 ring-strawberry-pink rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={localLabel}
                onChange={(e) => handleLabelChange(e.target.value)}
                maxLength={28}
                aria-label="Nama dan kota kamu"
                className="px-3.5 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown font-label text-label-md max-w-[210px]"
              />
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
                videocam
              </span>
            </div>

            <div className="w-full aspect-[4/5] rounded-lg border-2 border-caramel-brown overflow-hidden bg-surface-container">
              {cameraReady ? (
                <video
                  ref={bindLocalVideo}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <img
                  src={localCapture}
                  alt={`Pratinjau kamera ${localLabel}`}
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-sm">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {cameraReady ? 'check_circle' : 'photo_camera'}
                </span>
                <span>{cameraReady ? 'Kamera aktif' : 'Mode Pratinjau'}</span>
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">Kamera Kamu</span>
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
              title="Tekan untuk mulai hitung mundur tersinkron di kedua HP"
              className="w-24 h-24 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_6px_0_#4A3B32] hover:bg-primary-container active:translate-y-[3px] active:shadow-[0_2px_0_#4A3B32] flex items-center justify-center transition-all"
            >
              <span className="font-display text-display-lg tabular-nums">{countdown}</span>
            </button>

            <p className="font-body text-body-sm text-on-surface-variant text-center max-w-[220px] text-pretty">
              {isCounting
                ? 'Tahan senyum... Cheezu!'
                : 'Klik angka untuk jepret bersamaan dengan hitung mundur tersinkron'}
            </p>
          </div>

          {/* Right Card (Remote Friend WebRTC Live Stream or Snapshot) */}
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
              {remoteStreamReady ? (
                <video
                  ref={bindRemoteVideo}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <img
                  src={remoteCapture}
                  alt={`Pratinjau kamera ${remoteLabel}`}
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-sm">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {remoteStreamReady ? 'check_circle' : 'hourglass_empty'}
                </span>
                <span>{remoteStreamReady ? 'Live Stream Aktif' : 'Siap Terima Foto'}</span>
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">Kamera Teman</span>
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
              Hasil foto gabungan — 1 frame, 2 lokasi berbeda
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {localLabel} &amp; {remoteLabel === 'Menunggu Teman...' ? 'Temanmu' : remoteLabel} digabung dalam satu strip kenangan.
            </p>
          </div>

          <div className="relative flex items-center gap-2 bg-surface-container border-2 border-caramel-brown rounded-lg p-gutter-sm">
            <img
              src={localCapture}
              alt={`Foto ${localLabel}`}
              className="w-24 h-20 object-cover rounded-sm border-2 border-caramel-brown bg-butter-white"
            />
            <img
              src={remoteCapture}
              alt={`Foto ${remoteLabel}`}
              className="w-24 h-20 object-cover rounded-sm border-2 border-caramel-brown bg-butter-white"
            />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown font-display text-label-md -rotate-6 shadow-[0_2px_0_#4A3B32]">
              &lt;3
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownloadCombined('strip')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:translate-y-[3px] active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                download
              </span>
              <span>{downloading === 'strip' ? 'Menyiapkan...' : 'Unduh Bersama'}</span>
            </button>

            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownloadCombined('story')}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-plum-indigo text-butter-white border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:translate-y-[3px] disabled:opacity-60 font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                share
              </span>
              <span>{downloading === 'story' ? 'Membuat...' : 'Story 9:16'}</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
