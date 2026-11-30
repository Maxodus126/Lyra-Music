// Import playlist dari URL (Spotify / YouTube Music) langsung, ala Auralys.
// Resolusi dilakukan di Rust (server-side, bebas CORS), lalu dicocokkan ke library lokal.
import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Track } from "../../../shared/types/track";
import { fuzzyMatchTrack } from "../lib/parsers";

export interface RemoteTrack {
  title: string;
  artists: string;
  duration_ms?: number;
}

export interface UrlReviewItem {
  id: string;
  source: RemoteTrack;
  proposed: Track | null; // matched local track
  decision: "approve" | "deny";
}

interface ImportUrlSlice {
  open: boolean;
  url: string;
  items: UrlReviewItem[];
  loading: boolean;
  error: string | null;
  summary: { matched: number; unmatched: number } | null;
  openImport: () => void;
  closeImport: () => void;
  resolveUrl: (url: string) => Promise<void>;
  setDecision: (id: string, decision: "approve" | "deny") => void;
  setAll: (decision: "approve" | "deny") => void;
}

let seq = 1;
const newId = () => `urlimp_${Date.now().toString(36)}_${seq++}`;


export const useImportUrlStore = create<ImportUrlSlice>()((set, get) => ({
  open: false,
  url: "",
  items: [],
  loading: false,
  error: null,
  summary: null,

  openImport: () => set({ open: true, items: [], summary: null, error: null }),
  closeImport: () => set({ open: false }),

  resolveUrl: async (url) => {
    set({ loading: true, error: null, items: [], summary: null });
    try {
      const remote = await invoke<RemoteTrack[]>("resolve_playlist_url", {
        url,
      });
      const library = await invoke<Track[]>("list_local_tracks");
      const items: UrlReviewItem[] = remote.map((s) => {
        const hit = fuzzyMatchTrack(s, library);
        const proposed = hit ? (library.find((t) => t.id === hit.id) ?? null) : null;
        return { id: newId(), source: s, proposed, decision: proposed ? "approve" : "deny" };
      });
      set({
        items,
        summary: {
          matched: items.filter((i) => i.proposed).length,
          unmatched: items.filter((i) => !i.proposed).length,
        },
        loading: false,
      });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  setDecision: (id, decision) =>
    set({ items: get().items.map((i) => (i.id === id ? { ...i, decision } : i)) }),

  setAll: (decision) =>
    set({ items: get().items.map((i) => ({ ...i, decision })) }),
}));
