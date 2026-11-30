// Offline lyrics per track. Persisted to localStorage (small; synced lyric text).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { parseLrc, type Lyric } from "../../../shared/lyrics/lrc";

interface LyricsSlice {
  lyricByTrack: Record<string, Lyric>;
  setLyrics: (trackId: string, raw: string) => void;
  getLyrics: (trackId: string) => Lyric | null;
}

export const useLyricsStore = create<LyricsSlice>()(
  persist(
    (set, get) => ({
      lyricByTrack: {},

      setLyrics: (trackId, raw) => {
        const lyric = parseLrc(raw);
        set({
          lyricByTrack: { ...get().lyricByTrack, [trackId]: lyric },
        });
      },

      getLyrics: (trackId) => get().lyricByTrack[trackId] ?? null,
    }),
    { name: "lyra_lyrics" },
  ),
);
