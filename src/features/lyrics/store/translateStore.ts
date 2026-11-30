// Terjemahan lirik — gratis via endpoint publik Google Translate (client=gtx),
// dipanggil lewat command Rust `translate_google` (webview tidak bisa fetch
// lintas-origin; reqwest di backend). Cache per-track + serial rate-limit.
import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";

interface TranslateSlice {
  targetLang: string;
  setTargetLang: (lang: string) => void;
  /** translated per track id */
  cache: Record<string, string[]>;
  busy: Record<string, boolean>;
  translate: (trackId: string, lines: string[]) => Promise<void>;
  reset: (trackId: string) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useTranslateStore = create<TranslateSlice>()((set, get) => ({
  targetLang: "en",
  cache: {},
  busy: {},

  setTargetLang: (targetLang) => set({ targetLang }),

  translate: async (trackId, lines) => {
    const s = get();
    if (s.busy[trackId] || lines.length === 0) return;
    const existing = s.cache[trackId];
    if (existing && existing.length === lines.length) return;
    set({ busy: { ...s.busy, [trackId]: true }, cache: { ...s.cache, [trackId]: lines.map(() => "") } });

    const out: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) { out.push(line); continue; }
      try {
        const t = await invoke<string>("translate_google", { text: line, targetLang: s.targetLang });
        out.push(t);
      } catch {
        out.push(line);
      }
      // Rate-limit ~300ms antar baris (menghormati endpoint publik).
      await sleep(300);
    }
    set({
      busy: { ...get().busy, [trackId]: false },
      cache: { ...get().cache, [trackId]: out },
    });
  },

  reset: (trackId) => {
    const cache = { ...get().cache };
    delete cache[trackId];
    set({ cache });
  },
}));
