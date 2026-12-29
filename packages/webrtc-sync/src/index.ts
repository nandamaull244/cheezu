export type LdrConnectionState = 'waiting' | 'connected' | 'reconnecting';

export interface LdrParticipant {
  id: string;
  label: string;
  cameraActive: boolean;
  resolution: string;
}

export interface LdrRoomStylePayload {
  frameId: string;
  layout: string;
  customBgHex: string | null;
  customPattern: string;
  customFooterText: string;
  stickers: Array<{
    uid: string;
    stickerId?: string;
    imageUrl?: string;
    x: number;
    y: number;
    scale?: number;
    rotationDeg: number;
  }>;
}

export type LdrSyncEvent =
  | { type: 'JOIN'; participant: LdrParticipant }
  | { type: 'PARTICIPANT_UPDATE'; participant: LdrParticipant }
  | { type: 'LEAVE'; participantId: string }
  | { type: 'ROOM_STYLE'; senderId: string; style: LdrRoomStylePayload }
  | { type: 'START_COUNTDOWN'; senderId?: string; seconds: number; startedAt: number; slotIndex?: number }
  | { type: 'CAPTURED_FRAME'; participantId: string; label?: string; dataUrl: string; slotIndex?: number }
  | { type: 'RTC_OFFER'; senderId: string; sdp: RTCSessionDescriptionInit }
  | { type: 'RTC_ANSWER'; senderId: string; sdp: RTCSessionDescriptionInit }
  | { type: 'RTC_ICE'; senderId: string; candidate: RTCIceCandidateInit }
  | { type: 'PING'; sentAt: number }
  | { type: 'PONG'; sentAt: number };

export interface LdrChannelOptions {
  apiBase?: string;
  peerId?: string;
  onReady?: () => void;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates a friendly Cheezu LDR room code such as CZ-4F8K. */
export function generateLdrRoomCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `CZ-${suffix}`;
}

/**
 * Dual-transport LDR Room signaling adapter:
 * - Backend SSE + HTTP POST relay (`apiBase`) for cross-device / cross-city WebRTC P2P connections
 * - Local `BroadcastChannel` for instant same-browser multi-tab sync / offline demo
 */
export function createLdrChannel(
  roomCode: string,
  onMessage: (event: LdrSyncEvent) => void,
  options: LdrChannelOptions = {}
): {
  send: (event: LdrSyncEvent) => void;
  close: () => void;
} {
  if (typeof window === 'undefined') {
    return { send: () => {}, close: () => {} };
  }

  const normalized = roomCode.trim().toUpperCase();
  const peerId = options.peerId || `peer-${Math.random().toString(36).slice(2, 10)}`;
  const hasApiBase = options.apiBase !== undefined;
  const apiBase = (options.apiBase ?? '').replace(/\/+$/, '');

  const channel =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(`cheezu-ldr-${normalized}`)
      : null;

  if (channel) {
    channel.onmessage = (ev: MessageEvent<LdrSyncEvent & { _originPeerId?: string }>) => {
      if (ev.data?._originPeerId === peerId) return;
      onMessage(ev.data);
    };
  }

  let eventSource: EventSource | null = null;
  if (hasApiBase && typeof EventSource !== 'undefined') {
    try {
      const url = `${apiBase}/api/v1/ldr/rooms/${encodeURIComponent(normalized)}/events?peerId=${encodeURIComponent(peerId)}`;
      eventSource = new EventSource(url);
      eventSource.onopen = () => {
        options.onReady?.();
      };
      eventSource.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as LdrSyncEvent & { _originPeerId?: string };
          if (parsed?._originPeerId === peerId) return;
          onMessage(parsed);
        } catch {
          // Ignore keepalive or malformed event
        }
      };
    } catch {
      eventSource = null;
    }
  }

  return {
    send: (event: LdrSyncEvent) => {
      const envelope = { ...event, _originPeerId: peerId };
      channel?.postMessage(envelope);

      if (hasApiBase) {
        void fetch(`${apiBase}/api/v1/ldr/rooms/${encodeURIComponent(normalized)}/signal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ peerId, event }),
        }).catch(() => {});
      }
    },
    close: () => {
      channel?.close();
      eventSource?.close();
    },
  };
}

declare const process: { env: Record<string, string | undefined> };

/** Public STUN plus optional TURN relay (NEXT_PUBLIC_TURN_*, inlined at build). TURN is required when peers sit behind symmetric NAT or mobile carriers. */
export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  ...(process.env.NEXT_PUBLIC_TURN_URL
    ? [
        {
          urls: process.env.NEXT_PUBLIC_TURN_URL.split(','),
          username: process.env.NEXT_PUBLIC_TURN_USERNAME,
          credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
        },
      ]
    : []),
];

export function createLdrPeerConnection(params: {
  localStream: MediaStream | null;
  onRemoteStream: (stream: MediaStream) => void;
  onIceCandidate: (candidate: RTCIceCandidateInit) => void;
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
}): RTCPeerConnection | null {
  if (typeof window === 'undefined' || typeof RTCPeerConnection === 'undefined') {
    return null;
  }

  const pc = new RTCPeerConnection({ iceServers: DEFAULT_ICE_SERVERS });

  if (params.localStream && params.localStream.getVideoTracks().length > 0) {
    for (const track of params.localStream.getTracks()) {
      pc.addTrack(track, params.localStream);
    }
  } else if (typeof pc.addTransceiver === 'function') {
    // Reserve sendrecv video transceiver so late-granted camera tracks can use replaceTrack without renegotiation lock
    pc.addTransceiver('video', { direction: 'sendrecv' });
  }

  const outboundRemoteStream = new MediaStream();
  pc.ontrack = (ev) => {
    const incomingStream = ev.streams?.[0];
    if (incomingStream) {
      params.onRemoteStream(incomingStream);
      return;
    }
    if (ev.track) {
      outboundRemoteStream.addTrack(ev.track);
      params.onRemoteStream(outboundRemoteStream);
    }
  };

  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      params.onIceCandidate(ev.candidate.toJSON());
    }
  };

  pc.onconnectionstatechange = () => {
    params.onConnectionStateChange?.(pc.connectionState);
  };

  return pc;
}
