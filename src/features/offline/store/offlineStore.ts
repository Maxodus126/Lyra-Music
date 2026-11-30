// Offline mode + pre-cache download queue (Lyra's differentiation vs Liner).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cacheAudioBlob, getCachedAudio } from "../../../shared/storage/audioCache";

export interface QueueItem {
  id: string;
  title: string;
  artists: string;
  status: "queued" | "downloading" | "done" | "error";
  progress: number;
}

interface OfflineSlice {
  offline: boolean;
  queue: QueueItem[];
  setOffline: (v: boolean) => void;
  downloadTrack: (id: string, title: string, artists: string, url: string) => Promise<void>;
  isCached: (id: string) => Promise<boolean>;
}

export const useOfflineStore = create<OfflineSlice>()(
  persist(
    (set, get) => ({
      offline: false,
      queue: [],

      setOffline: (v) => set({ offline: v }),

      downloadTrack: async (id, title, artists, url) => {
        const existing = get().queue.find((q) => q.id === id);
        if (existing) return;
        set({ queue: [...get().queue, { id, title, artists, status: "downloading", progress: 0 }] });
        try {
          const resp = await fetch(url);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const blob = await resp.blob();
          await cacheAudioBlob(id, blob);
          set({
            queue: get().queue.map((q) => (q.id === id ? { ...q, status: "done", progress: 100 } : q)),
          });
        } catch {
          set({
            queue: get().queue.map((q) => (q.id === id ? { ...q, status: "error" } : q)),
          });
        }
      },

      isCached: async (id) => {
        const blob = await getCachedAudio(id);
        return !!blob;
      },
    }),
    { name: "lyra_offline", partialize: (s) => ({ queue: s.queue, offline: s.offline }) },
  ),
);
