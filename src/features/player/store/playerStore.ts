// Player state — single store partitioned into slices (mirrors Liner).
// The engine (playerEngine) owns the real <audio> and injects into this store.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Track } from "../../../shared/types/track";
import { EQ_ZERO, EQ_PRESETS, type EqGains } from "../lib/eqPresets";

export type PlaybackStatus = "idle" | "playing" | "paused" | "buffering";
export type RepeatMode = "off" | "all" | "one";

export type PlayerCommand =
  | { type: "PLAY_REQUESTED"; track: Track; queue?: Track[] }
  | { type: "PAUSE_REQUESTED" }
  | { type: "RESUME_REQUESTED" }
  | { type: "SEEK_COMMITTED"; positionMs: number }
  | { type: "NEXT_REQUESTED" }
  | { type: "PREV_REQUESTED" }
  | { type: "TOGGLE_SHUFFLE" }
  | { type: "CYCLE_REPEAT" }
  | { type: "SET_VOLUME"; volume: number }
  | { type: "SET_SPEED"; speed: number }
  | { type: "REMOVE_FROM_QUEUE"; trackId: string }
  | { type: "CLEAR_QUEUE" }
  | { type: "TRACK_CHANGED"; track: Track; index: number };

interface PlayerSlice {
  currentTrack: Track | null;
  status: PlaybackStatus;
  durationMs: number;
  positionMs: number;
  volume: number;
  speed: number;
  queue: Track[];
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  resumePositionMs: Record<string, number>;
  eqEnabled: boolean;
  eqGains: EqGains;
  eqPreset: string;
  sleepEndsAt: number | null;
  setResumePosition: (trackId: string, ms: number) => void;
  setEq: (band: string, gain: number) => void;
  toggleEq: () => void;
  applyEqPreset: (id: string) => void;
  moveInQueue: (from: number, to: number) => void;
  setSleepTimer: (minutes: number | null) => void;
}

interface PlayerActions {
  playTrack: (track: Track, queue?: Track[]) => void;
  toggle: () => void;
  seek: (positionMs: number) => void;
  next: () => void;
  prev: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (volume: number) => void;
  setSpeed: (speed: number) => void;
  removeFromQueue: (trackId: string) => void;
  clearQueue: () => void;
}

export type PlayerState = PlayerSlice & PlayerActions;

let dispatch: ((cmd: PlayerCommand) => void) | null = null;

export const setCommandDispatcher = (d: (cmd: PlayerCommand) => void) => {
  dispatch = d;
};

const queueIndex = (q: Track[], id: string) =>
  q.findIndex((t) => t.id === id);

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
  currentTrack: null,
  status: "idle",
  durationMs: 0,
  positionMs: 0,
  volume: 1,
  speed: 1,
  queue: [],
  currentIndex: -1,
  shuffle: false,
  repeat: "off",
  resumePositionMs: {},
  eqEnabled: false,
  eqGains: EQ_ZERO,
  eqPreset: "flat",
  sleepEndsAt: null,

  setResumePosition: (trackId, ms) => {
    set((s) => {
      const prev = s.resumePositionMs;
      const next = { ...prev, [trackId]: ms };
      return { resumePositionMs: next };
    });
  },

  setEq: (band, gain) =>
    set((s) => ({ eqGains: { ...s.eqGains, [band]: gain }, eqPreset: "custom" })),

  toggleEq: () => set((s) => ({ eqEnabled: !s.eqEnabled })),

  applyEqPreset: (id) => {
    const p = EQ_PRESETS.find((x) => x.id === id);
    if (p) set({ eqGains: { ...p.gains }, eqPreset: id });
  },

  moveInQueue: (from, to) => {
    const s = get();
    const q = [...s.queue];
    if (from < 0 || from >= q.length || to < 0 || to >= q.length || from === to) return;
    const [moved] = q.splice(from, 1);
    q.splice(to, 0, moved);
    let ci = s.currentIndex;
    if (from === ci) ci = to;
    else if (from < ci && to >= ci) ci -= 1;
    else if (from > ci && to <= ci) ci += 1;
    set({ queue: q, currentIndex: ci, currentTrack: q[ci] ?? s.currentTrack });
    dispatch?.({ type: "REMOVE_FROM_QUEUE", trackId: "__reorder__" });
    // Best-effort: engines that ignore the no-op keep playing the current track.
  },

  setSleepTimer: (minutes) => {
    if (minutes == null) set({ sleepEndsAt: null });
    else set({ sleepEndsAt: Date.now() + minutes * 60000 });
  },

  removeFromQueue: (trackId) => {
    const s = get();
    if (s.queue.length <= 1) {
      dispatch?.({ type: "CLEAR_QUEUE" });
      return;
    }
    const { queue, currentIndex } = s;
    const idx = queue.findIndex((t) => t.id === trackId);
    if (idx === -1) return;
    const nextQueue = queue.filter((t) => t.id !== trackId);
    const newIndex = idx < currentIndex ? currentIndex - 1 : idx === currentIndex ? -1 : currentIndex;
    set({ queue: nextQueue, currentIndex: newIndex });
    dispatch?.({ type: "REMOVE_FROM_QUEUE", trackId });
  },

  clearQueue: () => {
    set({ queue: [], currentIndex: -1, currentTrack: null, status: "idle" });
    dispatch?.({ type: "CLEAR_QUEUE" });
  },

  playTrack: (track, queue) => {
    const q = queue ?? get().queue;
    set({
      currentTrack: track,
      status: "buffering",
      queue: q,
      currentIndex: queueIndex(q, track.id),
    });
    dispatch?.({ type: "PLAY_REQUESTED", track, queue: q });
  },

  toggle: () => {
    const { status, currentTrack } = get();
    if (!currentTrack) return;
    dispatch?.(
      status === "playing"
        ? { type: "PAUSE_REQUESTED" }
        : { type: "RESUME_REQUESTED" },
    );
  },

  seek: (positionMs) => dispatch?.({ type: "SEEK_COMMITTED", positionMs }),

  next: () => dispatch?.({ type: "NEXT_REQUESTED" }),
  prev: () => dispatch?.({ type: "PREV_REQUESTED" }),
  toggleShuffle: () => dispatch?.({ type: "TOGGLE_SHUFFLE" }),
  cycleRepeat: () => dispatch?.({ type: "CYCLE_REPEAT" }),
  setVolume: (volume) => dispatch?.({ type: "SET_VOLUME", volume }),
  setSpeed: (speed) => dispatch?.({ type: "SET_SPEED", speed }),
    }),
    {
      name: "lyra_player",
      partialize: (s) => ({
        volume: s.volume,
        speed: s.speed,
        shuffle: s.shuffle,
        repeat: s.repeat,
        resumePositionMs: s.resumePositionMs,
        queue: s.queue,
        currentIndex: s.currentIndex,
        eqEnabled: s.eqEnabled,
        eqGains: s.eqGains,
        eqPreset: s.eqPreset,
      }),
      onRehydrateStorage: () => (state) => {
        // Restore the "current" track from the persisted queue (persistent queue).
        if (state?.queue?.length) {
          const idx = state.currentIndex >= 0 && state.currentIndex < state.queue.length ? state.currentIndex : 0;
          state.currentTrack = state.queue[idx] ?? null;
        }
      },
    },
  ),
);
