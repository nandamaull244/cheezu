'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  COLOR_FILTERS,
  composePhotoStrip,
  exportInstagramStory,
  getDefaultSlotsForLayout,
  getFramePatternCss,
  getReadableTextColor,
  STUDIO_LIGHTING_MODES,
  type FramePatternId,
  type LayoutType,
  type PlacedSticker,
} from '@cheezu/image-engine';
import {
  createLdrChannel,
  createLdrPeerConnection,
  type LdrRoomStylePayload,
} from '@cheezu/webrtc-sync';
import { BackgroundPicker, useBackgroundOptions } from '@/components/BackgroundPicker';
import { DEFAULT_SAMPLE_PHOTOS, useStudio } from '@/context/StudioContext';
import { API_BASE } from '@/lib/api';
import { composePair } from '@/lib/background';

const LDR_LABEL_KEY = 'cheezu_ldr_label';

function captureVideoSnapshot(
  video: HTMLVideoElement | null,
  mirrored: boolean
): string | null {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return null;
  const targetRatio = 4 / 5;
  const w = 640;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.save();
  if (mirrored) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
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
  return canvas.toDataURL('image/jpeg', 0.86);
}

export default function LdrRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const router = useRouter();
  const normalizedCode = decodeURIComponent(roomId).toUpperCase();

  const {
    layout,
    setLayout,
    frame,
    setFrameById,
    setAllSlots,
    slots,
    filterId,
    setFilterId,
    lightingId,
    setLightingId,
    proEffects,
    customBgHex,
    setCustomBgHex,
    customPattern,
    setCustomPattern,
    customFooterText,
    setCustomFooterText,
    stickers,
    replaceStickers,
    watermarkRemoved,
    paidFrames,
  } = useStudio();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<ReturnType<typeof createLdrChannel> | null>(null);
  const peerIdRef = useRef<string>(`chz-${Math.random().toString(36).slice(2, 9)}`);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remotePeerIdRef = useRef<string | null>(null);
  const makingOfferRef = useRef(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [remoteStreamReady, setRemoteStreamReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState<number>(3);
  const [isCounting, setIsCounting] = useState(false);
  const [localCapture, setLocalCapture] = useState<string>(DEFAULT_SAMPLE_PHOTOS[0]);
  const [remoteCapture, setRemoteCapture] = useState<string>(DEFAULT_SAMPLE_PHOTOS[1]);
  const bgOptions = useBackgroundOptions();
  const [bgId, setBgId] = useState<string | null>('builtin-studio-pastel');
  const [pairPhoto, setPairPhoto] = useState<string | null>(null);
  const [pairBusy, setPairBusy] = useState(false);
  const [pairNote, setPairNote] = useState<string | null>(null);
  const [peerConnected, setPeerConnected] = useState(false);
  const [webrtcState, setWebrtcState] = useState<string>('waiting');
  const [downloading, setDownloading] = useState<'strip' | 'story' | null>(null);
  const [styleBarOpen, setStyleBarOpen] = useState(false);

  const [localLabel, setLocalLabel] = useState('Kamu');
  const [remoteLabel, setRemoteLabel] = useState('Menunggu Teman...');

  const localLabelRef = useRef('Kamu');
  const isCountingRef = useRef(false);
  const countdownIntervalRef = useRef<number | null>(null);
  const shouldBroadcastStyleRef = useRef(false);
  const roomStyleRef = useRef<LdrRoomStylePayload>({
    frameId: frame.id,
    layout,
    customBgHex,
    customPattern,
    customFooterText,
    stickers,
  });
  const runSyncedCountdownRef = useRef<(seconds: number, broadcast: boolean) => void>(() => {});

  useEffect(() => {
    localLabelRef.current = localLabel;
  }, [localLabel]);

  useEffect(() => {
    roomStyleRef.current = {
      frameId: frame.id,
      layout,
      customBgHex,
      customPattern,
      customFooterText,
      stickers,
    };
  }, [customBgHex, customFooterText, customPattern, frame.id, layout, stickers]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LDR_LABEL_KEY);
      if (saved?.trim()) {
        setLocalLabel(saved.trim());
      }
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('styled') === '1') {
        shouldBroadcastStyleRef.current = true;
      }
    }
  }, []);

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
    if (remoteStreamReady && remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      void remoteVideoRef.current.play().catch(() => {});
    }
  }, [remoteStreamReady]);

  const activeFilter = COLOR_FILTERS.find((f) => f.id === filterId) ?? COLOR_FILTERS[0];
  const activeLighting =
    STUDIO_LIGHTING_MODES.find((m) => m.id === lightingId) ?? STUDIO_LIGHTING_MODES[0];

  const captureBothAndBroadcast = useCallback((captureRemoteToo: boolean) => {
    const label = localLabelRef.current.trim() || 'Kamu';
    const localSnap = captureVideoSnapshot(localVideoRef.current, true);
    if (localSnap) {
      setLocalCapture(localSnap);
      channelRef.current?.send({
        type: 'CAPTURED_FRAME',
        participantId: peerIdRef.current,
        label,
        dataUrl: localSnap,
      });
    }

    if (captureRemoteToo) {
      const remoteSnap = captureVideoSnapshot(remoteVideoRef.current, true);
      if (remoteSnap) {
        setRemoteCapture(remoteSnap);
      }
    }
  }, []);

  const runSyncedCountdown = useCallback(
    (seconds: number, broadcast: boolean) => {
      if (isCountingRef.current) return;
      if (broadcast) {
        channelRef.current?.send({
          type: 'START_COUNTDOWN',
          senderId: peerIdRef.current,
          seconds,
          startedAt: Date.now(),
        });
      }
      isCountingRef.current = true;
      setIsCounting(true);
      let current = seconds;
      setCountdown(current);

      if (countdownIntervalRef.current) {
        window.clearInterval(countdownIntervalRef.current);
      }
      countdownIntervalRef.current = window.setInterval(() => {
        current -= 1;
        if (current <= 0) {
          if (countdownIntervalRef.current) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          setCountdown(3);
          isCountingRef.current = false;
          setIsCounting(false);
          captureBothAndBroadcast(true);
        } else {
          setCountdown(current);
        }
      }, 1000);
    },
    [captureBothAndBroadcast]
  );

  useEffect(() => {
    runSyncedCountdownRef.current = runSyncedCountdown;
  }, [runSyncedCountdown]);

  const applyIncomingStyle = useCallback(
    (style: LdrRoomStylePayload) => {
      if (style.frameId) setFrameById(style.frameId);
      if (style.layout && style.layout !== 'custom') {
        setLayout(style.layout as LayoutType);
      }
      setCustomBgHex(style.customBgHex ?? null);
      if (style.customPattern) setCustomPattern(style.customPattern as FramePatternId);
      setCustomFooterText(style.customFooterText ?? '');
      if (Array.isArray(style.stickers)) {
        replaceStickers(
          style.stickers.map((s) => ({
            uid: s.uid,
            stickerId: s.stickerId as PlacedSticker['stickerId'],
            imageUrl: s.imageUrl,
            x: s.x,
            y: s.y,
            scale: s.scale,
            rotationDeg: s.rotationDeg,
          }))
        );
      }
    },
    [replaceStickers, setCustomBgHex, setCustomFooterText, setCustomPattern, setFrameById, setLayout]
  );

  const applyIncomingStyleRef = useRef(applyIncomingStyle);
  useEffect(() => {
    applyIncomingStyleRef.current = applyIncomingStyle;
  }, [applyIncomingStyle]);

  // Initialize local camera + cross-device SSE signaling + WebRTC PeerConnection
  useEffect(() => {
    let cancelled = false;
    const myPeerId = peerIdRef.current;

    const flushPendingIce = async (pc: RTCPeerConnection) => {
      if (!pc.remoteDescription) return;
      const queued = pendingIceRef.current.splice(0, pendingIceRef.current.length);
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // Ignore malformed/stale candidate
        }
      }
    };

    const ensurePeerConnection = (forceRecreate = false) => {
      if (forceRecreate && pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
        pendingIceRef.current = [];
      }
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
          if (state === 'failed') {
            setRemoteStreamReady(false);
          }
        },
      });
      pcRef.current = pc;
      return pc;
    };

    const attachLocalTrackToPeer = (stream: MediaStream) => {
      const pc = pcRef.current;
      const videoTrack = stream.getVideoTracks()[0];
      if (!pc || !videoTrack) return;
      // Prefer the negotiated transceiver (has a mid): an unnegotiated placeholder is never matched to a remote offer
      const videoTransceivers = pc
        .getTransceivers()
        .filter((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
      const videoTransceiver = videoTransceivers.find((t) => t.mid !== null) ?? videoTransceivers[0];
      if (videoTransceiver) {
        videoTransceiver.direction = 'sendrecv';
        void videoTransceiver.sender.replaceTrack(videoTrack).catch(() => {});
        return;
      }
      const existingSenders = pc.getSenders();
      if (!existingSenders.some((s) => s.track?.id === videoTrack.id)) {
        pc.addTrack(videoTrack, stream);
      }
    };

    const sendJoinAndStyle = () => {
      channelRef.current?.send({
        type: 'JOIN',
        participant: {
          id: myPeerId,
          label: localLabelRef.current,
          cameraActive: Boolean(localStreamRef.current),
          resolution: 'HD',
        },
      });
      if (shouldBroadcastStyleRef.current) {
        channelRef.current?.send({
          type: 'ROOM_STYLE',
          senderId: myPeerId,
          style: roomStyleRef.current,
        });
      }
    };

    const sendOfferIfEligible = async (remoteId: string) => {
      const pc = ensurePeerConnection();
      if (!pc) return;
      if (localStreamRef.current) {
        attachLocalTrackToPeer(localStreamRef.current);
      }
      // Deterministic offerer (larger peerId) initiates WebRTC offer; avoid redundant re-offers if already connecting/connected
      const alreadyNegotiated =
        remotePeerIdRef.current === remoteId &&
        (pc.connectionState === 'connected' ||
          pc.connectionState === 'connecting' ||
          pc.signalingState !== 'stable');
      if (alreadyNegotiated || makingOfferRef.current) return;

      remotePeerIdRef.current = remoteId;
      if (myPeerId > remoteId) {
        try {
          makingOfferRef.current = true;
          const offer = await pc.createOffer();
          if (pc.signalingState !== 'stable') return;
          await pc.setLocalDescription(offer);
          channelRef.current?.send({ type: 'RTC_OFFER', senderId: myPeerId, sdp: offer });
        } catch {
          // Ignore glare / aborted offer
        } finally {
          makingOfferRef.current = false;
        }
      }
    };

    const ch = createLdrChannel(
      normalizedCode,
      async (event) => {
        if (event.type === 'JOIN') {
          if (event.participant.id === myPeerId) return;
          const isNewPeer = remotePeerIdRef.current !== event.participant.id;
          setPeerConnected(true);
          setRemoteLabel(event.participant.label || 'Temanmu');

          if (isNewPeer && pcRef.current && pcRef.current.connectionState === 'failed') {
            ensurePeerConnection(true);
          }

          if (shouldBroadcastStyleRef.current) {
            ch.send({
              type: 'ROOM_STYLE',
              senderId: myPeerId,
              style: roomStyleRef.current,
            });
          }

          if (myPeerId > event.participant.id) {
            await sendOfferIfEligible(event.participant.id);
          } else {
            // Reply with JOIN only once per peer discovery so the offerer starts cleanly
            if (isNewPeer || !pcRef.current?.remoteDescription) {
              remotePeerIdRef.current = event.participant.id;
              ch.send({
                type: 'JOIN',
                participant: {
                  id: myPeerId,
                  label: localLabelRef.current,
                  cameraActive: Boolean(localStreamRef.current),
                  resolution: 'HD',
                },
              });
            }
          }
        } else if (event.type === 'PARTICIPANT_UPDATE') {
          if (event.participant.id === myPeerId) return;
          setPeerConnected(true);
          setRemoteLabel(event.participant.label || 'Temanmu');
        } else if (event.type === 'ROOM_STYLE' && event.senderId !== myPeerId) {
          applyIncomingStyleRef.current(event.style);
        } else if (event.type === 'RTC_OFFER' && event.senderId !== myPeerId) {
          const pc = ensurePeerConnection(
            pcRef.current?.connectionState === 'failed' || pcRef.current?.connectionState === 'closed'
          );
          if (!pc) return;
          if (localStreamRef.current) {
            attachLocalTrackToPeer(localStreamRef.current);
          }
          remotePeerIdRef.current = event.senderId;
          const polite = myPeerId < event.senderId;
          const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
          if (offerCollision && !polite) {
            return;
          }
          try {
            if (offerCollision && polite) {
              await pc.setLocalDescription({ type: 'rollback' });
            }
            await pc.setRemoteDescription(new RTCSessionDescription(event.sdp));
            // The offer created a fresh video transceiver; make it send our camera too (otherwise the offerer sees nothing)
            pc.getTransceivers().forEach((t) => {
              if (t.mid !== null && t.receiver.track?.kind === 'video') t.direction = 'sendrecv';
            });
            if (localStreamRef.current) attachLocalTrackToPeer(localStreamRef.current);
            await flushPendingIce(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ch.send({ type: 'RTC_ANSWER', senderId: myPeerId, sdp: answer });
          } catch {
            // Ignore transient signaling race
          }
        } else if (event.type === 'RTC_ANSWER' && event.senderId !== myPeerId) {
          const pc = pcRef.current;
          if (!pc) return;
          try {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(event.sdp));
              await flushPendingIce(pc);
            }
          } catch {
            // Ignore late/duplicate answer
          }
        } else if (event.type === 'RTC_ICE' && event.senderId !== myPeerId) {
          const pc = pcRef.current;
          if (!pc || !pc.remoteDescription) {
            pendingIceRef.current.push(event.candidate);
          } else {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(event.candidate));
            } catch {
              // Ignore late ICE
            }
          }
        } else if (event.type === 'START_COUNTDOWN') {
          runSyncedCountdownRef.current(event.seconds, false);
        } else if (event.type === 'CAPTURED_FRAME' && event.participantId !== myPeerId) {
          setPeerConnected(true);
          setRemoteCapture(event.dataUrl);
          if (event.label) setRemoteLabel(event.label);
        } else if (event.type === 'LEAVE' && event.participantId !== myPeerId) {
          if (remotePeerIdRef.current === event.participantId) {
            remotePeerIdRef.current = null;
          }
          setRemoteStreamReady(false);
          setPeerConnected(false);
        }
      },
      { apiBase: API_BASE, peerId: myPeerId, onReady: sendJoinAndStyle }
    );

    channelRef.current = ch;
    ensurePeerConnection();
    sendJoinAndStyle();

    // Retry discovery every 2.5s until WebRTC peer stream is established (self-heals regardless of join order)
    const discoveryTimer = window.setInterval(() => {
      if (cancelled || remoteStreamRef.current) return;
      sendJoinAndStyle();
    }, 2500);

    async function bootCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError(
            window.isSecureContext
              ? 'Browser belum mendukung kamera.'
              : 'Kamera hanya aktif lewat HTTPS. Buka halaman ini dengan alamat https://.'
          );
        } else {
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
          attachLocalTrackToPeer(stream);
          ch.send({
            type: 'PARTICIPANT_UPDATE',
            participant: {
              id: myPeerId,
              label: localLabelRef.current,
              cameraActive: true,
              resolution: 'HD',
            },
          });
        }
      } catch (err) {
        setCameraReady(false);
        setCameraError(
          (err as DOMException)?.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan kamera di pengaturan browser, lalu muat ulang.'
            : 'Kamera tidak bisa dibuka. Pastikan tidak dipakai aplikasi lain.'
        );
      }
    }

    void bootCamera();

    return () => {
      cancelled = true;
      window.clearInterval(discoveryTimer);
      if (countdownIntervalRef.current) {
        window.clearInterval(countdownIntervalRef.current);
      }
      channelRef.current?.close();
      pcRef.current?.close();
      pcRef.current = null;
      remotePeerIdRef.current = null;
      pendingIceRef.current = [];
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [normalizedCode]);

  const handleLabelChange = (nextVal: string) => {
    setLocalLabel(nextVal);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LDR_LABEL_KEY, nextVal);
    }
    channelRef.current?.send({
      type: 'PARTICIPANT_UPDATE',
      participant: {
        id: peerIdRef.current,
        label: nextVal.trim() || 'Kamu',
        cameraActive: cameraReady,
        resolution: 'HD',
      },
    });
  };

  const handleCopyCode = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/ldr/${encodeURIComponent(normalizedCode)}`
        : normalizedCode;
    await navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  // Aspect of one frame slot, so both people fit the slot without being cropped
  const pairAspect = (() => {
    if (!frame.overlayUrl) return layout === 'horizontal' ? 360 / 440 : 4 / 3;
    const slot = (
      frame.slots && frame.slots.length > 0
        ? frame.slots
        : getDefaultSlotsForLayout(
            frame.layoutType && frame.layoutType !== 'custom' ? frame.layoutType : layout
          )
    )[0];
    if (!slot) return 1;
    const ratio =
      (slot.width * (frame.canvasWidth || 600)) / (slot.height * (frame.canvasHeight || 1800));
    return Math.min(2.2, Math.max(0.6, ratio));
  })();

  // Both people in ONE image, standing on the chosen background, repeated in every slot
  useEffect(() => {
    const bgUrl = bgOptions.find((o) => o.id === bgId)?.imageUrl ?? null;
    let cancelled = false;
    setPairBusy(true);
    setPairNote(null);
    composePair(localCapture, remoteCapture, bgUrl, pairAspect)
      .catch(() => {
        if (!cancelled && bgUrl) setPairNote('Background gagal diterapkan, foto ditampilkan apa adanya.');
        return composePair(localCapture, remoteCapture, null, pairAspect);
      })
      .then((url) => !cancelled && setPairPhoto(url))
      .catch(() => {})
      .finally(() => !cancelled && setPairBusy(false));
    return () => {
      cancelled = true;
    };
  }, [localCapture, remoteCapture, bgId, bgOptions, pairAspect]);

  const buildCombinedSlots = () => {
    const targetCount = frame.overlayUrl ? (frame.slotCount ?? slots.length) : slots.length;
    return Array.from({ length: targetCount }, () => pairPhoto ?? localCapture);
  };

  const handleOpenResultStudio = () => {
    setAllSlots(buildCombinedSlots(), { backgroundBaked: true });
    router.push('/result');
  };

  const handleDownloadCombined = async (format: 'strip' | 'story') => {
    setDownloading(format);
    try {
      const isUnlocked = frame.isPremium && Boolean(paidFrames[frame.id]);
      const showWatermark = !watermarkRemoved && !isUnlocked;
      const merged = await composePhotoStrip({
        photos: buildCombinedSlots(),
        layout,
        theme: frame,
        filterId,
        stickers,
        showWatermark,
        proEffects,
        customBgHex: customBgHex ?? undefined,
        customPattern,
        customFooterText:
          customFooterText.trim() ||
          `${localLabel.trim() || 'Kamu'} & ${remoteLabel === 'Menunggu Teman...' ? 'Temanmu' : remoteLabel}`,
      });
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

  const activeBgHex = customBgHex ?? frame.frameBgHex;
  const activeTextHex = customBgHex ? getReadableTextColor(activeBgHex) : frame.textColorHex;
  const liveFilterCss =
    activeFilter.cssFilter !== 'none' ? activeFilter.cssFilter : undefined;
  const screenLightingStyle: React.CSSProperties =
    lightingId === 'off'
      ? {}
      : {
          boxShadow: `inset 0 0 0 12px ${activeLighting.ringColor}, inset 0 0 40px 12px ${activeLighting.glowColor}`,
        };

  return (
    <div
      className="min-h-screen flex flex-col bg-warm-cream text-caramel-brown transition-[box-shadow] duration-200"
      style={screenLightingStyle}
    >
      {/* Top Status & Customize Header */}
      <header className="w-full max-w-[1280px] mx-auto px-page-margin pt-gutter-lg pb-gutter-sm">
        <div className="bg-butter-white border-2 border-caramel-brown rounded-2xl shadow-[0_6px_0_#E6D8C5] px-gutter-md sm:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <Link
              href="/ldr"
              aria-label="Kembali ke lobi LDR"
              className="cheezu-press inline-flex items-center justify-center w-9 h-9 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
            </Link>

            <span className="font-title text-title-sm sm:text-title-md text-caramel-brown">
              LDR {normalizedCode}
            </span>

            <button
              type="button"
              onClick={handleCopyCode}
              aria-label={`Salin link room ${normalizedCode}`}
              className="cheezu-press inline-flex items-center justify-center gap-1 px-3 h-8 rounded-full bg-primary-container text-on-primary-container border-2 border-caramel-brown hover:bg-cheddar-yellow font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span>{copied ? 'Link Tersalin' : 'Salin Link'}</span>
            </button>

            <Link
              href={`/select?ldr=${encodeURIComponent(normalizedCode)}`}
              className="cheezu-press inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-surface-container font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                style
              </span>
              <span>Frame: {frame.name}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStyleBarOpen((v) => !v)}
              className={`cheezu-press inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-2 border-caramel-brown font-label text-label-sm ${
                styleBarOpen ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream text-caramel-brown'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                auto_fix_high
              </span>
              <span>Filter &amp; Cahaya</span>
            </button>

            <span
              role="status"
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border-2 border-caramel-brown ${
                peerConnected
                  ? 'bg-matcha-green text-on-secondary'
                  : 'bg-primary-container text-on-primary-container'
              }`}
            >
              <span className="font-label text-label-sm tabular-nums">
                {remoteStreamReady || webrtcState === 'connected'
                  ? 'WebRTC Tersambung'
                  : peerConnected
                    ? 'Teman Bergabung'
                    : 'Menunggu Teman...'}
              </span>
            </span>
          </div>
        </div>

        {/* Optional Quick Filter & Lighting Bar (same experience as regular booth) */}
        {styleBarOpen && (
          <div className="cheezu-drawer-up mt-2 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-md flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-label text-label-sm text-caramel-brown mr-1">Filter:</span>
              {COLOR_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterId(f.id)}
                  className={`cheezu-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    filterId === f.id ? 'bg-cheddar-yellow text-on-primary' : 'bg-warm-cream'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-caramel-brown"
                    style={{ backgroundColor: f.swatchHex }}
                  />
                  <span>{f.name}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-outline-variant">
              <span className="font-label text-label-sm text-caramel-brown mr-1">Ring Light:</span>
              {STUDIO_LIGHTING_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLightingId(m.id)}
                  className={`cheezu-press px-2.5 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                    lightingId === m.id ? 'bg-primary-container text-on-primary-container' : 'bg-warm-cream'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-page-margin py-gutter-md flex flex-col justify-between gap-gutter-lg">
        {/* Dual-Camera Stage */}
        <section
          aria-label="Panggung Kamera Ganda LDR"
          className="grid grid-cols-1 lg:grid-cols-11 gap-gutter-md items-center"
        >
          {/* Left Card (Local User: same controls for Host and Guest) */}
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
                  style={{ filter: liveFilterCss }}
                />
              ) : (
                <img
                  src={localCapture}
                  alt={`Pratinjau kamera ${localLabel}`}
                  className="w-full h-full object-cover"
                  style={{ filter: liveFilterCss }}
                />
              )}
            </div>

            {cameraError && !cameraReady && (
              <p role="alert" className="font-body text-body-sm text-error">
                {cameraError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-sm">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {cameraReady ? 'check_circle' : 'photo_camera'}
                </span>
                <span>{cameraReady ? 'Kamera aktif' : 'Kamera nonaktif'}</span>
              </span>
              <button
                type="button"
                disabled={isCounting}
                onClick={() => captureBothAndBroadcast(false)}
                className="cheezu-press inline-flex items-center gap-1 px-3 py-1 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-primary-container font-label text-label-sm disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  camera
                </span>
                <span>Jepret Foto Saya</span>
              </button>
            </div>
          </article>

          {/* Center Connector: Synced Dual-Capture Shutter */}
          <div className="lg:col-span-3 flex flex-col items-center justify-center gap-gutter-md py-gutter-md">
            <div className="w-full flex items-center gap-gutter-xs">
              <div className="flex-1 border-t-2 border-dashed border-caramel-brown" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown font-label text-label-sm whitespace-nowrap">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  sync
                </span>
                <span>Foto Berdua</span>
              </span>
              <div className="flex-1 border-t-2 border-dashed border-caramel-brown" aria-hidden="true" />
            </div>

            <button
              type="button"
              disabled={isCounting}
              onClick={() => runSyncedCountdown(3, true)}
              title="Tekan untuk memotret kedua kamera bersamaan (3 detik)"
              aria-label="Jepret berdua dengan hitung mundur 3 detik"
              className="cheezu-press w-24 h-24 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_6px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_2px_0_#4A3B32] flex items-center justify-center"
            >
              <span
                key={isCounting ? countdown : 'idle'}
                className={
                  isCounting
                    ? 'cheezu-countdown-digit font-display text-display-lg tabular-nums'
                    : 'font-display text-display-lg tabular-nums'
                }
              >
                {countdown}
              </span>
            </button>

            <p className="font-body text-body-sm text-on-surface-variant text-center max-w-[230px] text-pretty">
              {isCounting
                ? 'Tahan senyum... kedua kamera memotret bersamaan!'
                : 'Klik angka agar kedua HP memotret bersamaan, atau jepret sendiri di kartu kamera.'}
            </p>
          </div>

          {/* Right Card (Remote Friend WebRTC Live Stream or Snapshot) */}
          <article className="lg:col-span-4 bg-butter-white border-2 border-matcha-green ring-2 ring-matcha-green rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-caramel-brown font-label text-label-md">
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
                  style={{ filter: liveFilterCss }}
                />
              ) : (
                <img
                  src={remoteCapture}
                  alt={`Pratinjau kamera ${remoteLabel}`}
                  className="w-full h-full object-cover"
                  style={{ filter: liveFilterCss }}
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

        {/* Bottom Combined Strip Dock (Uses selected frame & links straight to /result) */}
        <section
          aria-label="Hasil Foto Gabungan"
          className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col md:flex-row items-center justify-between gap-gutter-lg"
        >
          <div className="flex flex-col gap-1 text-center md:text-left">
            <h1 className="font-title text-title-lg text-caramel-brown">
              Frame aktif: {frame.name}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {localLabel} &amp; {remoteLabel === 'Menunggu Teman...' ? 'Temanmu' : remoteLabel} digabung dalam bingkai pilihanmu.
            </p>
          </div>

          <div
            className="relative flex flex-col gap-1 border-2 border-caramel-brown rounded-lg p-gutter-sm"
            style={getFramePatternCss(activeBgHex, customPattern)}
          >
            <div className="relative flex items-center gap-2">
              <img
                src={pairPhoto ?? localCapture}
                alt={`Foto bersama ${localLabel} dan ${remoteLabel}`}
                className="w-48 object-cover rounded-sm border-2 border-caramel-brown bg-butter-white"
                style={{ filter: liveFilterCss, aspectRatio: pairAspect }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px]" style={{ color: activeTextHex }}>
              <span className="font-display truncate">{customFooterText.trim() || frame.footerLabel}</span>
              <span className="font-label shrink-0">{stickers.length} stiker</span>
            </div>
          </div>

          <div className="w-full md:w-64 shrink-0 flex flex-col gap-1">
            <BackgroundPicker options={bgOptions} value={bgId} onChange={setBgId} busy={pairBusy} />
            {pairNote && (
              <p role="status" className="font-body text-body-sm text-on-surface-variant">
                {pairNote}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenResultStudio}
              className="cheezu-press inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:shadow-[0_1px_0_#4A3B32] font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                tune
              </span>
              <span>Edit Stiker &amp; Filter</span>
            </button>

            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownloadCombined('strip')}
              className="cheezu-press inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                download
              </span>
              <span>{downloading === 'strip' ? 'Menyiapkan...' : 'Unduh Strip'}</span>
            </button>

            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownloadCombined('story')}
              className="cheezu-press inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 font-label text-label-md"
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
