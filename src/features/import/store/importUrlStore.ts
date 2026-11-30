// Import playlist dari URL (Spotify / YouTube Music) langsung, ala Auralys.
// Resolusi dilakukan di Rust (server-side, bebas CORS). Streaming-first:
// tiap track dicocokkan ke YouTube (InnerTube) → dibuatkan playlist yang
// langsung bisa diputar, tanpa perlu pustaka / file lokal.
import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Track } from "../../../shared/types/track";

export interface RemoteTrack {
  title: string;
  artists: string;
  duration_ms?: number;
}

export interface StreamCandidate {
  id: string;
  title: string;
  artists: string;
  duration_ms: number;
  cover_url: string;
}

export type ResolveState = "idle" | "searching" | "ready" | "error";

export interface UrlReviewItem {
  id: string;
  source: RemoteTrack;
  /** Resolved YouTube candidate (playable). */
  stream: Track | null;
  /** resolve status of this item */
  state: "ok" | "fail";
  decision: "approve" | "deny";
}

interface ImportUrlSlice {
  open: boolean;
  url: string;
  items: UrlReviewItem[];
  loading: boolean;
  error: string | null;
  summary: { matched: number; failed: number } | null;
  openImport: () => void;
  closeImport: () => void;
  resolveUrl: (url: string) => Promise<void>;
  setDecision: (id: string, decision: "approve" | "deny") => void;
  setAll: (decision: "approve" | "deny") => void;
}

let seq = 1;
const newId = () => `urlimp_${Date.now().toString(36)}_${seq++}`;

/** Search YouTube for a track and turn the top hit into a playable Track. */
async function resolveToStream(src: RemoteTrack): Promise<Track | null> {
  const query = [src.artists, src.title].filter(Boolean).join(" ");
  if (!query.trim()) return null;
  let cands: StreamCandidate[] = [];
  try {
    cands = await invoke<StreamCandidate[]>("stream_search", { query: query.trim() });
  } catch {
    return null;
  }
  const hit = cands[0];
  if (!hit) return null;
  let url = "";
  try {
    url = await invoke<string>("stream_resolve_url", { videoId: hit.id });
  } catch {
    return null;
  }
  if (!url) return null;
  return {
    id: `yt_${hit.id}`,
    title: hit.title || src.title,
    artists: hit.artists || src.artists,
    durationMs: hit.duration_ms || src.duration_ms || 0,
    coverUrl: hit.cover_url || undefined,
    url,
  };
}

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
    let remote: RemoteTrack[] = [];
    try {
      remote = await invoke<RemoteTrack[]>("resolve_playlist_url", { url });
    } catch (e) {
      set({ error: String(e), loading: false });
      return;
    }
    if (remote.length === 0) {
      set({ error: "Tidak ada track ditemukan di playlist.", loading: false });
      return;
    }
    const items: UrlReviewItem[] = await Promise.all(
      remote.map(async (s) => {
        const stream = await resolveToStream(s);
        return {
          id: newId(),
          source: s,
          stream,
          state: stream ? "ok" : "fail",
          decision: stream ? "approve" : "deny",
        };
      }),
    );
    set({
      items,
      summary: {
        matched: items.filter((i) => i.state === "ok").length,
        failed: items.filter((i) => i.state === "fail").length,
      },
      loading: false,
    });
  },

  setDecision: (id, decision) =>
    set({ items: get().items.map((i) => (i.id === id ? { ...i, decision } : i)) }),

  setAll: (decision) =>
    set({ items: get().items.map((i) => ({ ...i, decision })) }),
}));
