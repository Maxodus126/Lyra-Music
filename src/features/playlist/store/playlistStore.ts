// Local playlists (offline substitute for cloud playlists) — persisted.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

interface PlaylistSlice {
  playlists: Playlist[];
  createPlaylist: (name: string) => string;
  deletePlaylist: (id: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  addToPlaylist: (id: string, trackId: string) => void;
  removeFromPlaylist: (id: string, trackId: string) => void;
  reorderTrackIds: (playlistId: string, trackIds: string[]) => void;
}

let seq = 1;
const newId = () => `pl_${Date.now().toString(36)}_${seq++}`;

export const usePlaylistStore = create<PlaylistSlice>()(
  persist(
    (set, get) => ({
      playlists: [],

      createPlaylist: (name) => {
        const id = newId();
        set({
          playlists: [
            ...get().playlists,
            { id, name, trackIds: [], createdAt: Date.now() },
          ],
        });
        return id;
      },

      deletePlaylist: (id) =>
        set({ playlists: get().playlists.filter((p) => p.id !== id) }),

      renamePlaylist: (id, name) =>
        set({
          playlists: get().playlists.map((p) =>
            p.id === id ? { ...p, name } : p,
          ),
        }),

      addToPlaylist: (id, trackId) =>
        set({
          playlists: get().playlists.map((p) =>
            p.id === id && !p.trackIds.includes(trackId)
              ? { ...p, trackIds: [...p.trackIds, trackId] }
              : p,
          ),
        }),

      removeFromPlaylist: (id, trackId) =>
        set({
          playlists: get().playlists.map((p) =>
            p.id === id
              ? { ...p, trackIds: p.trackIds.filter((t) => t !== trackId) }
              : p,
          ),
        }),

      reorderTrackIds: (playlistId, trackIds) =>
        set({
          playlists: get().playlists.map((p) =>
            p.id === playlistId ? { ...p, trackIds } : p,
          ),
        }),
    }),
    { name: "lyra_playlists" },
  ),
);
