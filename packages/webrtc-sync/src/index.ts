export type LdrConnectionState = 'waiting' | 'connected' | 'reconnecting';

export interface LdrParticipant {
  id: string;
  label: string;
  cameraActive: boolean;
  resolution: string;
}

export type LdrSyncEvent =
  | { type: 'JOIN'; participant: LdrParticipant }
  | { type: 'START_COUNTDOWN'; seconds: number; startedAt: number }
  | { type: 'CAPTURED_FRAME'; participantId: string; dataUrl: string }
  | { type: 'PING'; sentAt: number }
  | { type: 'PONG'; sentAt: number };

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
 * Lightweight local BroadcastChannel signaling adapter.
 * Allows real two-tab LDR Room synchronization during Wave 1 before
 * upgrading transport to the NestJS WebSocket gateway in Wave 3.
 */
export function createLdrChannel(
  roomCode: string,
  onMessage: (event: LdrSyncEvent) => void
): {
  send: (event: LdrSyncEvent) => void;
  close: () => void;
} {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return { send: () => {}, close: () => {} };
  }

  const channel = new BroadcastChannel(`cheezu-ldr-${roomCode.toUpperCase()}`);
  channel.onmessage = (ev: MessageEvent<LdrSyncEvent>) => {
    onMessage(ev.data);
  };

  return {
    send: (event: LdrSyncEvent) => channel.postMessage(event),
    close: () => channel.close(),
  };
}
