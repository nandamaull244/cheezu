'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PRO_EFFECTS,
  FRAME_THEMES,
  frameSupportsLayout,
  LAYOUT_OPTIONS,
  type FilterId,
  type FramePatternId,
  type FrameTheme,
  type LayoutType,
  type PlacedSticker,
  type ProEffectSettings,
  type StudioLightingId,
} from '@cheezu/image-engine';
import { fetchFrames } from '@/lib/api';

export const DEFAULT_SAMPLE_PHOTOS = [
  '/samples/sample-1.svg',
  '/samples/sample-2.svg',
  '/samples/sample-3.svg',
  '/samples/sample-4.svg',
];

interface StudioContextValue {
  sessionId: string | null;
  setSessionId: (id: string | null) => void;
  framesCatalog: FrameTheme[];
  refreshFrames: () => Promise<void>;
  layout: LayoutType;
  setLayout: (layout: LayoutType) => void;
  frame: FrameTheme;
  setFrameById: (id: string) => void;
  setCustomFrame: (customFrame: FrameTheme) => void;
  /** Photo slots (supports 3..6 photos depending on frame/layout). */
  slots: (string | null)[];
  setSlotPhoto: (index: number, dataUrl: string | null) => void;
  /** True when slot photos already contain a chosen background (LDR pair), so the result page must not cut them again. */
  backgroundBaked: boolean;
  setAllSlots: (nextSlots: (string | null)[], opts?: { backgroundBaked?: boolean }) => void;
  resetSlots: () => void;
  filterId: FilterId;
  setFilterId: (filterId: FilterId) => void;
  lightingId: StudioLightingId;
  setLightingId: (id: StudioLightingId) => void;
  lightingIntensity: 'low' | 'medium' | 'max';
  setLightingIntensity: (level: 'low' | 'medium' | 'max') => void;
  exposure: number;
  setExposure: (val: number) => void;
  proEffects: ProEffectSettings;
  setProEffects: React.Dispatch<React.SetStateAction<ProEffectSettings>>;
  customBgHex: string | null;
  setCustomBgHex: (hex: string | null) => void;
  customPattern: FramePatternId;
  setCustomPattern: (pattern: FramePatternId) => void;
  customFooterText: string;
  setCustomFooterText: (text: string) => void;
  stickers: PlacedSticker[];
  addSticker: (
    payload: { stickerId?: PlacedSticker['stickerId']; imageUrl?: string },
    coords?: { x: number; y: number }
  ) => void;
  updateStickerPosition: (uid: string, x: number, y: number) => void;
  updateStickerTransform: (
    uid: string,
    patch: { scale?: number; rotationDeg?: number }
  ) => void;
  removeSticker: (uid: string) => void;
  replaceStickers: (next: PlacedSticker[]) => void;
  clearStickers: () => void;
  watermarkRemoved: boolean;
  setWatermarkRemoved: (removed: boolean) => void;
  paidFrames: Record<string, boolean>;
  markFramePaid: (frameId: string) => void;
  markFramesPaid: (frameIds: string[]) => void;
}

const PAID_FRAMES_STORAGE_KEY = 'cheezu.paidFrames.v1';
const LAST_SESSION_STORAGE_KEY = 'cheezu.lastSessionId.v1';

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [sessionId, setSessionIdState] = useState<string | null>(null);
  const [framesCatalog, setFramesCatalog] = useState<FrameTheme[]>(FRAME_THEMES);
  const [layout, setLayoutState] = useState<LayoutType>('strip-1x4');
  const [activeFrame, setActiveFrame] = useState<FrameTheme>(FRAME_THEMES[0]);
  const [slots, setSlots] = useState<(string | null)[]>([null, null, null, null]);
  const [filterId, setFilterId] = useState<FilterId>('warm-latte');
  const [lightingId, setLightingId] = useState<StudioLightingId>('warm-ring');
  const [lightingIntensity, setLightingIntensity] = useState<'low' | 'medium' | 'max'>('medium');
  const [exposure, setExposure] = useState<number>(102);
  const [proEffects, setProEffects] = useState<ProEffectSettings>(DEFAULT_PRO_EFFECTS);
  const [customBgHex, setCustomBgHex] = useState<string | null>(null);
  const [customPattern, setCustomPattern] = useState<FramePatternId>('solid');
  const [customFooterText, setCustomFooterText] = useState<string>('');
  const [stickers, setStickers] = useState<PlacedSticker[]>([
    { uid: 'init-daisy', stickerId: 'daisy', x: 0.88, y: 0.06, scale: 1, rotationDeg: 12 },
    { uid: 'init-cheese', stickerId: 'cheese', x: 0.1, y: 0.89, scale: 1, rotationDeg: -12 },
  ]);
  const [watermarkRemoved, setWatermarkRemoved] = useState<boolean>(false);
  const [paidFrames, setPaidFrames] = useState<Record<string, boolean>>({});
  const [backgroundBaked, setBackgroundBaked] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PAID_FRAMES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') setPaidFrames(parsed);
      }
      const lastSid = window.localStorage.getItem(LAST_SESSION_STORAGE_KEY);
      if (lastSid && !lastSid.startsWith('local-')) {
        setSessionIdState(lastSid);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setSessionId = (id: string | null) => {
    setSessionIdState(id);
    try {
      if (id && !id.startsWith('local-')) {
        window.localStorage.setItem(LAST_SESSION_STORAGE_KEY, id);
      } else if (!id) {
        window.localStorage.removeItem(LAST_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
  };

  const layoutRef = useRef<LayoutType>(layout);
  layoutRef.current = layout;

  const refreshFrames = useCallback(async () => {
    const list = await fetchFrames(false);
    setFramesCatalog(list);
    setActiveFrame((prev) => {
      const stillExists = list.find((f) => f.id === prev.id);
      if (stillExists) return stillExists;
      return list.find((f) => frameSupportsLayout(f, layoutRef.current)) ?? list[0] ?? prev;
    });
  }, []);

  useEffect(() => {
    void refreshFrames();
  }, [refreshFrames]);

  const getSlotCountForLayout = (l: LayoutType): number =>
    LAYOUT_OPTIONS.find((opt) => opt.id === l)?.slotCount ?? 4;

  const setLayout = (nextLayout: LayoutType) => {
    setLayoutState(nextLayout);
    let nextFrame = activeFrame;
    if (!frameSupportsLayout(activeFrame, nextLayout)) {
      const matching =
        framesCatalog.find((f) => Boolean(f.overlayUrl) && frameSupportsLayout(f, nextLayout)) ??
        framesCatalog.find((f) => frameSupportsLayout(f, nextLayout)) ??
        FRAME_THEMES[0];
      nextFrame = matching;
      setActiveFrame(matching);
    }
    const targetSlots = nextFrame.overlayUrl
      ? (nextFrame.slotCount ?? getSlotCountForLayout(nextLayout))
      : getSlotCountForLayout(nextLayout);
    setSlots((prev) =>
      prev.length === targetSlots
        ? prev
        : Array.from({ length: targetSlots }, (_, i) => prev[i] ?? null)
    );
  };

  const setFrameById = (id: string) => {
    const found =
      framesCatalog.find((item) => item.id === id) ??
      FRAME_THEMES.find((item) => item.id === id);
    if (found) {
      setActiveFrame(found);
      const nextLayout =
        found.layoutType && found.layoutType !== 'custom' ? found.layoutType : layout;
      if (found.overlayUrl && found.layoutType && found.layoutType !== 'custom') {
        setLayoutState(found.layoutType);
      }
      const targetSlots = found.overlayUrl
        ? (found.slotCount ?? getSlotCountForLayout(nextLayout))
        : getSlotCountForLayout(nextLayout);
      setSlots((prev) => {
        if (prev.length === targetSlots) return prev;
        return Array.from({ length: targetSlots }, (_, i) => prev[i] ?? null);
      });
    }
  };

  const setCustomFrame = (customFrame: FrameTheme) => {
    setActiveFrame(customFrame);
    const targetSlots = customFrame.slotCount ?? 4;
    setSlots(Array.from({ length: targetSlots }, () => null));
  };

  const setSlotPhoto = (index: number, dataUrl: string | null) => {
    setSlots((prev) => prev.map((item, idx) => (idx === index ? dataUrl : item)));
  };

  const setAllSlots = (nextSlots: (string | null)[], opts?: { backgroundBaked?: boolean }) => {
    setSlots(nextSlots);
    setBackgroundBaked(opts?.backgroundBaked ?? false);
  };

  const resetSlots = () => {
    setBackgroundBaked(false);
    const targetSlots = activeFrame.overlayUrl
      ? (activeFrame.slotCount ?? getSlotCountForLayout(layout))
      : getSlotCountForLayout(layout);
    setSlots(Array.from({ length: targetSlots }, () => null));
  };

  const addSticker = (
    payload: {
      stickerId?: PlacedSticker['stickerId'];
      imageUrl?: string;
    },
    coords?: { x: number; y: number }
  ) => {
    const uid = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetIndex = stickers.length % 6;
    const presetSpots = [
      { x: 0.82, y: 0.24, rot: 10 },
      { x: 0.16, y: 0.38, rot: -10 },
      { x: 0.84, y: 0.56, rot: 8 },
      { x: 0.15, y: 0.72, rot: -8 },
      { x: 0.5, y: 0.12, rot: 4 },
      { x: 0.78, y: 0.85, rot: 14 },
    ];
    const spot = presetSpots[offsetIndex];
    const x = coords ? Math.min(0.95, Math.max(0.05, coords.x)) : spot.x;
    const y = coords ? Math.min(0.95, Math.max(0.05, coords.y)) : spot.y;
    setStickers((prev) => [
      ...prev,
      {
        uid,
        stickerId: payload.stickerId,
        imageUrl: payload.imageUrl,
        x,
        y,
        scale: 1,
        rotationDeg: coords ? 0 : spot.rot,
      },
    ]);
  };

  const updateStickerPosition = (uid: string, x: number, y: number) => {
    setStickers((prev) =>
      prev.map((item) =>
        item.uid === uid
          ? {
              ...item,
              x: Math.min(0.95, Math.max(0.05, x)),
              y: Math.min(0.95, Math.max(0.05, y)),
            }
          : item
      )
    );
  };

  const updateStickerTransform = (
    uid: string,
    patch: { scale?: number; rotationDeg?: number }
  ) => {
    setStickers((prev) =>
      prev.map((item) =>
        item.uid === uid
          ? {
              ...item,
              ...(patch.scale !== undefined
                ? { scale: Math.min(2.5, Math.max(0.5, patch.scale)) }
                : {}),
              ...(patch.rotationDeg !== undefined
                ? { rotationDeg: patch.rotationDeg }
                : {}),
            }
          : item
      )
    );
  };

  const removeSticker = (uid: string) => {
    setStickers((prev) => prev.filter((item) => item.uid !== uid));
  };

  const replaceStickers = (next: PlacedSticker[]) => {
    setStickers(next);
  };

  const clearStickers = () => {
    setStickers([]);
  };

  const markFramePaid = (id: string) => {
    setPaidFrames((prev) => {
      const next = { ...prev, [id]: true };
      try {
        window.localStorage.setItem(PAID_FRAMES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const markFramesPaid = (ids: string[]) => {
    if (!ids.length) return;
    setPaidFrames((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        if (id) next[id] = true;
      }
      try {
        window.localStorage.setItem(PAID_FRAMES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <StudioContext.Provider
      value={{
        sessionId,
        setSessionId,
        framesCatalog,
        refreshFrames,
        layout,
        setLayout,
        frame: activeFrame,
        setFrameById,
        setCustomFrame,
        slots,
        setSlotPhoto,
        backgroundBaked,
        setAllSlots,
        resetSlots,
        filterId,
        setFilterId,
        lightingId,
        setLightingId,
        lightingIntensity,
        setLightingIntensity,
        exposure,
        setExposure,
        proEffects,
        setProEffects,
        customBgHex,
        setCustomBgHex,
        customPattern,
        setCustomPattern,
        customFooterText,
        setCustomFooterText,
        stickers,
        addSticker,
        updateStickerPosition,
        updateStickerTransform,
        removeSticker,
        replaceStickers,
        clearStickers,
        watermarkRemoved,
        setWatermarkRemoved,
        paidFrames,
        markFramePaid,
        markFramesPaid,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
