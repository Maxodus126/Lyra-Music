// Library state shared across pages (tracks, liked set, import status).
// Liked tracks persist to localStorage; track list lives in Rust userData.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { toClientTrack, type Track, type TrackEntry } from "../../../shared/types/track";
import { useToastStore } from "../../../shared/ui/toast";

interface LibrarySlice {
  tracks: Track[];
  loading: boolean;
  importing: boolean;
  error: string | null;
  liked: string[];
  /** Load library. Skip if already loaded (unless `force` — used after import/remove). */
  refresh: (force?: boolean) => Promise<void>;
  importTracks: () => Promise<void>;
  removeTrack: (id: string) => Promise<void>;
  toggleLike: (id: string) => void;
  isLiked: (id: string) => boolean;
}

export const useLibraryStore = create<LibrarySlice>()(
  persist(
    (set, get) => ({
      tracks: [],
      loading: false,
      importing: false,
      error: null,
      liked: [],

      refresh: async (force = false) => {
        if (!force && get().tracks.length > 0 && !get().loading) return;
        set({ loading: true, error: null });
        try {
          const entries = await invoke<TrackEntry[]>("list_local_tracks");
          set({ tracks: entries.map(toClientTrack) });
        } catch (e) {
          set({ error: String(e) });
          useToastStore.getState().show(`Gagal memuat library: ${String(e)}`, "error");
        } finally {
          set({ loading: false });
        }
      },

      importTracks: async () => {
        const selected = await open({
          multiple: true,
          filters: [
            { name: "Audio", extensions: ["mp3", "flac", "wav", "ogg", "opus", "m4a", "webm", "aac"] },
          ],
        });
        if (!selected) return;
        const paths = Array.isArray(selected) ? selected : [selected];
        if (paths.length === 0) return;
        set({ importing: true, error: null });
        try {
          const result = await invoke<TrackEntry[]>("import_local_tracks", { paths });
          await get().refresh(true);
          useToastStore.getState().show(
            result.length > 0
              ? `✓ ${result.length} track berhasil diimpor`
              : "Tidak ada track yang berhasil diimpor (periksa format/izin file)",
            result.length > 0 ? "success" : "error",
          );
        } catch (e) {
          const msg = String(e);
          set({ error: msg });
          useToastStore.getState().show(`Impor gagal: ${msg}`, "error");
        } finally {
          set({ importing: false });
        }
      },

      removeTrack: async (id) => {
        await invoke("remove_local_track", { id });
        await get().refresh(true);
      },

      toggleLike: (id) => {
        const liked = get().liked;
        set({ liked: liked.includes(id) ? liked.filter((x) => x !== id) : [...liked, id] });
      },

      isLiked: (id) => get().liked.includes(id),
    }),
    { name: "lyra_liked", partialize: (s) => ({ liked: s.liked }) },
  ),
);
