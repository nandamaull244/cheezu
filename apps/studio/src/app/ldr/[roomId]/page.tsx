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
import { composePair, prewarmBackgroundCutout } from '@/lib/background';
import { playCountdownBeep, playShutterSound, unlockAudio } from '@/lib/sound';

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
  const [isSequence, setIsSequence] = useState(false);
  const [autoMultiShot, setAutoMultiShot] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const targetCount = Math.max(
    1,
    frame.overlayUrl ? (frame.slotCount ?? slots.length) : slots.length
  );
  const [localShots, setLocalShots] = useState<(string | null)[]>(() =>
    Array.from({ length: targetCount }, () => null)
  );
  const [remoteShots, setRemoteShots] = useState<(string | null)[]>(() =>
    Array.from({ length: targetCount }, () => null)
  );
  const [pairShots, setPairShots] = useState<(string | null)[]>(() =>
    Array.from({ length: targetCount }, () => null)
  );
  const [activeShotIdx, setActiveShotIdx] = useState(0);

  const bgOptions = useBackgroundOptions();
  const [bgId, setBgId] = useState<string | null>('builtin-studio-pastel');
  const [pairBusy, setPairBusy] = useState(false);
  const [pairProgress, setPairProgress] = useState<string | null>(null);
  const [pairNote, setPairNote] = useState<string | null>(null);
  const [peerConnected, setPeerConnected] = useState(false);
  const [webrtcState, setWebrtcState] = useState<string>('waiting');
  const [downloading, setDownloading] = useState<'strip' | 'story' | null>(null);
  const [styleBarOpen, setStyleBarOpen] = useState(false);

  const [localLabel, setLocalLabel] = useState('Kamu');
  const [remoteLabel, setRemoteLabel] = useState('Menunggu Teman...');

  const localLabelRef = useRef('Kamu');
  const isCountingRef = useRef(false);
  const sequenceCancelRef = useRef(false);
  const soundEnabledRef = useRef(true);
  const activeShotIdxRef = useRef(0);
  const pairCacheRef = useRef<Map<string, string>>(new Map());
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
  const runSyncedCountdownRef = useRef<
    (seconds: number, slotIndex: number, broadcast: boolean) => Promise<boolean>
  >(async () => false);

  useEffect(() => {
    localLabelRef.current = localLabel;
  }, [localLabel]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    activeShotIdxRef.current = activeShotIdx;
  }, [activeShotIdx]);

  useEffect(() => {
    prewarmBackgroundCutout();
  }, []);

  useEffect(() => {
    setLocalShots((prev) =>
      prev.length === targetCount
        ? prev
        : Array.from({ length: targetCount }, (_, i) => prev[i] ?? null)
    );
    setRemoteShots((prev) =>
      prev.length === targetCount
        ? prev
        : Array.from({ length: targetCount }, (_, i) => prev[i] ?? null)
    );
    setPairShots((prev) =>
      prev.length === targetCount
        ? prev
        : Array.from({ length: targetCount }, (_, i) => prev[i] ?? null)
    );
    setActiveShotIdx((idx) => Math.min(idx, Math.max(0, targetCount - 1)));
  }, [targetCount]);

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

  const captureBothAndBroadcast = useCallback(
    (captureRemoteToo: boolean, slotIdx = activeShotIdxRef.current) => {
      const targetIdx = Math.max(0, Math.min(targetCount - 1, slotIdx));
      if (soundEnabledRef.current) playShutterSound();
      const label = localLabelRef.current.trim() || 'Kamu';
      const localSnap = captureVideoSnapshot(localVideoRef.current, true);
      if (localSnap) {
        setLocalShots((prev) => prev.map((v, i) => (i === targetIdx ? localSnap : v)));
        channelRef.current?.send({
          type: 'CAPTURED_FRAME',
          participantId: peerIdRef.current,
          label,
          dataUrl: localSnap,
          slotIndex: targetIdx,
        });
      }

      if (captureRemoteToo) {
        const remoteSnap = captureVideoSnapshot(remoteVideoRef.current, true);
        if (remoteSnap) {
          setRemoteShots((prev) => prev.map((v, i) => (i === targetIdx ? remoteSnap : v)));
        }
      }
    },
    [targetCount]
  );

  const runSyncedCountdown = useCallback(
    (seconds: number, slotIndex: number, broadcast: boolean): Promise<boolean> => {
      if (isCountingRef.current) return Promise.resolve(false);
      const targetIdx = Math.max(0, Math.min(targetCount - 1, slotIndex));
      setActiveShotIdx(targetIdx);

      if (broadcast) {
        channelRef.current?.send({
          type: 'START_COUNTDOWN',
          senderId: peerIdRef.current,
          seconds,
          startedAt: Date.now(),
          slotIndex: targetIdx,
        });
      }

      isCountingRef.current = true;
      setIsCounting(true);
      let current = seconds;
      setCountdown(current);
      if (soundEnabledRef.current) playCountdownBeep(current);

      if (countdownIntervalRef.current) {
        window.clearInterval(countdownIntervalRef.current);
      }

      return new Promise<boolean>((resolve) => {
        countdownIntervalRef.current = window.setInterval(() => {
          if (sequenceCancelRef.current && broadcast) {
            if (countdownIntervalRef.current) {
              window.clearInterval(countdownIntervalRef.current);
              countdownIntervalRef.current = null;
            }
            setCountdown(3);
            isCountingRef.current = false;
            setIsCounting(false);
            resolve(false);
            return;
          }
          current -= 1;
          if (current <= 0) {
            if (countdownIntervalRef.current) {
              window.clearInterval(countdownIntervalRef.current);
              countdownIntervalRef.current = null;
            }
            setCountdown(3);
            isCountingRef.current = false;
            setIsCounting(false);
            captureBothAndBroadcast(true, targetIdx);
            resolve(true);
          } else {
            setCountdown(current);
            if (soundEnabledRef.current) playCountdownBeep(current);
          }
        }, 1000);
      });
    },
    [captureBothAndBroadcast, targetCount]
  );

  useEffect(() => {
    runSyncedCountdownRef.current = runSyncedCountdown;
  }, [runSyncedCountdown]);

  const filledShotCount = localShots.filter((v, i) => Boolean(v || remoteShots[i])).length;
  const remainingShotCount = Math.max(0, targetCount - filledShotCount);

  const handleStartLdrCapture = async (singleSlotOnly = false) => {
    if (isCountingRef.current || isSequence) return;
    if (soundEnabled) unlockAudio();
    sequenceCancelRef.current = false;

    if (singleSlotOnly || !autoMultiShot || targetCount <= 1) {
      await runSyncedCountdown(3, activeShotIdx, true);
      return;
    }

    const allEmptyOrIndices = Array.from({ length: targetCount }, (_, i) => i);
    const emptyIndices = allEmptyOrIndices.filter((i) => !localShots[i] && !remoteShots[i]);
    const targets = emptyIndices.length > 0 ? emptyIndices : allEmptyOrIndices;

    if (emptyIndices.length === 0) {
      setLocalShots(Array.from({ length: targetCount }, () => null));
      setRemoteShots(Array.from({ length: targetCount }, () => null));
      setPairShots(Array.from({ length: targetCount }, () => null));
    }

    setIsSequence(true);
    try {
      for (let t = 0; t < targets.length; t++) {
        if (sequenceCancelRef.current) break;
        const ok = await runSyncedCountdown(3, targets[t], true);
        if (!ok || sequenceCancelRef.current) break;
        if (t < targets.length - 1) {
          await new Promise((r) => window.setTimeout(r, 1100));
        }
      }
    } finally {
      setIsSequence(false);
    }
  };

  const handleCancelLdrSequence = () => {
    sequenceCancelRef.current = true;
    if (countdownIntervalRef.current) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    isCountingRef.current = false;
    setIsCounting(false);
    setIsSequence(false);
    setCountdown(3);
  };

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
          void runSyncedCountdownRef.current(event.seconds, event.slotIndex ?? 0, false);
        } else if (event.type === 'CAPTURED_FRAME' && event.participantId !== myPeerId) {
          setPeerConnected(true);
          const idx = Math.max(0, Math.min(targetCount - 1, event.slotIndex ?? activeShotIdxRef.current));
          setRemoteShots((prev) => prev.map((v, i) => (i === idx ? event.dataUrl : v)));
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
  }, [normalizedCode, targetCount]);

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
    if (!frame.overlayUrl) return layout === 'horizontal' || layout === '1x1-portrait' ? 360 / 440 : 4 / 3;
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

  // Both people in ONE image per slot (incremental + cached so updating 1 slot never recomputes unchanged slots)
  useEffect(() => {
    const bgUrl = bgOptions.find((o) => o.id === bgId)?.imageUrl ?? null;
    let cancelled = false;

    async function composeAllSlots() {
      const workIndices = Array.from({ length: targetCount }, (_, i) => i).filter(
        (i) => i === 0 || Boolean(localShots[i] || remoteShots[i])
      );
      setPairBusy(true);
      setPairNote(null);
      const total = workIndices.length;

      try {
        const nextResults = Array.from({ length: targetCount }, (_, i) => pairShots[i] ?? null);
        for (let step = 0; step < workIndices.length; step++) {
          if (cancelled) return;
          const idx = workIndices[step];
          const lSrc = localShots[idx] ?? DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length];
          const rSrc =
            remoteShots[idx] ?? DEFAULT_SAMPLE_PHOTOS[(idx + 1) % DEFAULT_SAMPLE_PHOTOS.length];
          const cacheKey = `${bgUrl ?? 'plain'}|${pairAspect.toFixed(3)}|${lSrc.slice(-48)}|${rSrc.slice(-48)}`;
          const cached = pairCacheRef.current.get(cacheKey);
          if (cached) {
            nextResults[idx] = cached;
            continue;
          }
          setPairProgress(`Memproses ${step + 1}/${total}...`);
          await new Promise((r) => window.setTimeout(r, 0));
          let composed: string;
          try {
            composed = await composePair(lSrc, rSrc, bgUrl, pairAspect);
          } catch {
            if (!cancelled && bgUrl) {
              setPairNote('Background gagal diterapkan, foto ditampilkan apa adanya.');
            }
            composed = await composePair(lSrc, rSrc, null, pairAspect);
          }
          if (cancelled) return;
          if (pairCacheRef.current.size >= 32) {
            pairCacheRef.current.delete(pairCacheRef.current.keys().next().value as string);
          }
          pairCacheRef.current.set(cacheKey, composed);
          nextResults[idx] = composed;
          setPairShots([...nextResults]);
        }
        if (!cancelled) setPairShots(nextResults);
      } finally {
        if (!cancelled) {
          setPairBusy(false);
          setPairProgress(null);
        }
      }
    }

    void composeAllSlots();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localShots, remoteShots, bgId, bgOptions, pairAspect, targetCount]);

  const firstReadyPair = pairShots.find(Boolean) ?? DEFAULT_SAMPLE_PHOTOS[0];
  const buildCombinedSlots = () =>
    Array.from({ length: targetCount }, (_, i) => pairShots[i] ?? firstReadyPair);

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
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) unlockAudio();
              }}
              aria-label={soundEnabled ? 'Matikan suara aba-aba' : 'Nyalakan suara aba-aba'}
              title={soundEnabled ? 'Suara aba-aba aktif' : 'Suara aba-aba mati'}
              className={`cheezu-press inline-flex items-center justify-center w-8 h-8 rounded-full border-2 border-caramel-brown ${
                soundEnabled ? 'bg-primary-container text-on-primary-container' : 'bg-warm-cream text-caramel-brown'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {soundEnabled ? 'volume_up' : 'volume_off'}
              </span>
            </button>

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
                  src={localShots[activeShotIdx] ?? DEFAULT_SAMPLE_PHOTOS[0]}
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
                disabled={isCounting || isSequence}
                onClick={() => {
                  if (soundEnabled) unlockAudio();
                  captureBothAndBroadcast(false, activeShotIdx);
                }}
                className="cheezu-press inline-flex items-center gap-1 px-3 py-1 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-primary-container font-label text-label-sm disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  camera
                </span>
                <span>Jepret Slot {activeShotIdx + 1}</span>
              </button>
            </div>
          </article>

          {/* Center Connector: Synced Multi-Shot Dual-Capture Shutter */}
          <div className="lg:col-span-3 flex flex-col items-center justify-center gap-gutter-sm py-gutter-md">
            <div className="w-full flex items-center gap-gutter-xs">
              <div className="flex-1 border-t-2 border-dashed border-caramel-brown" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-caramel-brown font-label text-label-sm whitespace-nowrap">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  sync
                </span>
                <span>
                  Slot {activeShotIdx + 1} / {targetCount}
                </span>
              </span>
              <div className="flex-1 border-t-2 border-dashed border-caramel-brown" aria-hidden="true" />
            </div>

            <button
              type="button"
              disabled={isCounting || isSequence}
              onClick={() => void handleStartLdrCapture(false)}
              title={`Tekan sekali untuk memotret otomatis (${targetCount} pose berdua)`}
              aria-label={`Jepret berdua ${targetCount} slot otomatis`}
              className="cheezu-press w-24 h-24 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_6px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_2px_0_#4A3B32] flex flex-col items-center justify-center disabled:opacity-80"
            >
              <span
                key={isCounting ? countdown : 'idle'}
                className={
                  isCounting
                    ? 'cheezu-countdown-digit font-display text-display-lg leading-none tabular-nums'
                    : 'font-display text-display-lg leading-none tabular-nums'
                }
              >
                {countdown}
              </span>
              {!isCounting && (
                <span className="font-label text-[10px] leading-none mt-0.5">
                  {autoMultiShot && remainingShotCount > 0
                    ? `Oto ${remainingShotCount}x`
                    : autoMultiShot
                      ? `Ulang ${targetCount}x`
                      : `Slot ${activeShotIdx + 1}`}
                </span>
              )}
            </button>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={isCounting || isSequence}
                onClick={() => setAutoMultiShot((v) => !v)}
                className={`px-3 py-1 rounded-full border border-caramel-brown font-label text-label-sm ${
                  autoMultiShot ? 'bg-primary-container text-on-primary-container' : 'bg-warm-cream'
                }`}
              >
                {autoMultiShot ? `Otomatis (${targetCount}x)` : '1 Slot Saja'}
              </button>
              {isSequence && (
                <button
                  type="button"
                  onClick={handleCancelLdrSequence}
                  className="px-3 py-1 rounded-full bg-error-container text-on-error-container border border-caramel-brown font-label text-label-sm"
                >
                  Batalkan
                </button>
              )}
            </div>

            <p className="font-body text-body-sm text-on-surface-variant text-center max-w-[230px] text-pretty">
              {isCounting
                ? `Pose ${activeShotIdx + 1}/${targetCount}... tahan senyum!`
                : autoMultiShot
                  ? `Sekali klik angka untuk foto otomatis ${targetCount} pose berdua.`
                  : `Ketuk angka untuk memotret Slot ${activeShotIdx + 1} saja.`}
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
                  src={remoteShots[activeShotIdx] ?? DEFAULT_SAMPLE_PHOTOS[1]}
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
          className="bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-1 text-center md:text-left">
              <h1 className="font-title text-title-lg text-caramel-brown">
                Frame aktif: {frame.name} ({filledShotCount}/{targetCount} pose)
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                {localLabel} &amp; {remoteLabel === 'Menunggu Teman...' ? 'Temanmu' : remoteLabel} · ketuk slot untuk foto ulang 1 pose.
              </p>
            </div>

            <div
              className="relative flex flex-col gap-1.5 border-2 border-caramel-brown rounded-lg p-gutter-sm"
              style={getFramePatternCss(activeBgHex, customPattern)}
            >
              <div className="relative grid grid-cols-2 sm:flex sm:items-center gap-1.5">
                {Array.from({ length: targetCount }).map((_, idx) => {
                  const isFilled = Boolean(localShots[idx] || remoteShots[idx]);
                  const selected = activeShotIdx === idx;
                  const thumb = pairShots[idx] ?? firstReadyPair;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveShotIdx(idx)}
                      className={`relative rounded-sm border-2 overflow-hidden bg-butter-white transition-all ${
                        selected
                          ? 'border-cheddar-yellow ring-2 ring-cheddar-yellow'
                          : 'border-caramel-brown'
                      }`}
                    >
                      <img
                        src={thumb}
                        alt={`Pose ${idx + 1}`}
                        className={`w-20 sm:w-24 object-cover ${isFilled ? 'opacity-100' : 'opacity-45'}`}
                        style={{ filter: liveFilterCss, aspectRatio: pairAspect }}
                      />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-butter-white/90 border border-caramel-brown font-label text-[10px] leading-none">
                        #{idx + 1}
                      </span>
                    </button>
                  );
                })}
                {pairBusy && (
                  <div className="absolute inset-0 z-10 rounded-sm bg-warm-cream/80 flex items-center justify-center gap-1.5 px-2 font-label text-label-sm text-caramel-brown">
                    <span className="material-symbols-outlined text-[16px] animate-spin" aria-hidden="true">
                      progress_activity
                    </span>
                    <span>{pairProgress || 'Memotong background...'}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-[10px]" style={{ color: activeTextHex }}>
                <span className="font-display truncate">{customFooterText.trim() || frame.footerLabel}</span>
                <span className="font-label shrink-0">{stickers.length} stiker</span>
              </div>
            </div>

            <div className="w-full md:w-64 shrink-0 flex flex-col gap-1">
              <BackgroundPicker
                options={bgOptions}
                value={bgId}
                onChange={setBgId}
                busy={pairBusy}
                progressLabel={pairProgress}
              />
              {pairNote && (
                <p role="status" className="font-body text-body-sm text-on-surface-variant">
                  {pairNote}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 pt-2 border-t border-outline-variant">
            {filledShotCount > 0 && (
              <button
                type="button"
                disabled={isCounting || isSequence}
                onClick={() => void handleStartLdrCapture(true)}
                className="cheezu-press inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-warm-cream text-caramel-brown border-2 border-caramel-brown hover:bg-primary-container font-label text-label-sm disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  replay
                </span>
                <span>Ulang Pose #{activeShotIdx + 1}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenResultStudio}
              className="cheezu-press inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-matcha-green text-on-secondary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] active:shadow-[0_1px_0_#4A3B32] font-label text-label-md"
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
              className="cheezu-press inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-strawberry-pink text-on-tertiary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-tertiary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 font-label text-label-md"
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
              className="cheezu-press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-butter-white text-caramel-brown border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] hover:bg-primary-container active:shadow-[0_1px_0_#4A3B32] disabled:opacity-60 font-label text-label-md"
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
