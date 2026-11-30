// Import review state — mirrors Liner's ImportReviewModal flow:
// imported tracks are matched to the local library, and the user approves or
// denies each match before it is added to a playlist.
import { create } from "zustand";
import type { Track } from "../../../shared/types/track";
import { normalizeTrackKey, type ImportedTrack } from "../lib/parsers";

export interface ReviewItem {
  id: string;
  source: ImportedTrack;
  proposed: Track | null; // matched local track
  decision: "approve" | "deny";
}

interface ImportSlice {
  open: boolean;
  items: ReviewItem[];
  summary: { matched: number; unmatched: number } | null;
  openImport: (source: ImportedTrack[], library: Track[]) => void;
  closeImport: () => void;
  setDecision: (id: string, decision: "approve" | "deny") => void;
  setAll: (decision: "approve" | "deny") => void;
}

let seq = 1;
const newId = () => `imp_${Date.now().toString(36)}_${seq++}`;

function matchByKey(library: Track[]): Map<string, Track> {
  const map = new Map<string, Track>();
  for (const t of library) {
    const key = normalizeTrackKey(t.title, t.artists);
    if (!map.has(key)) map.set(key, t);
  }
  return map;
}

function fuzzyMatch(source: ImportedTrack, library: Track[]): Track | null {
  const map = matchByKey(library);
  const exact = map.get(normalizeTrackKey(source.title, source.artists));
  if (exact) return exact;
  // fallback: title-only match
  const want = source.title.trim().toLowerCase();
  if (want.length < 3) return null;
  return library.find((t) => t.title.trim().toLowerCase() === want) ?? null;
}

export const useImportStore = create<ImportSlice>()((set, get) => ({
  open: false,
  items: [],
  summary: null,

  openImport: (source, library) => {
    const items: ReviewItem[] = source.map((s) => {
      const proposed = fuzzyMatch(s, library);
      return {
        id: newId(),
        source: s,
        proposed,
        decision: proposed ? "approve" : "deny",
      };
    });
    set({
      open: true,
      items,
      summary: {
        matched: items.filter((i) => i.proposed).length,
        unmatched: items.filter((i) => !i.proposed).length,
      },
    });
  },

  closeImport: () => set({ open: false, items: [], summary: null }),

  setDecision: (id, decision) =>
    set({ items: get().items.map((i) => (i.id === id ? { ...i, decision } : i)) }),

  setAll: (decision) => set({ items: get().items.map((i) => ({ ...i, decision })) }),
}));
