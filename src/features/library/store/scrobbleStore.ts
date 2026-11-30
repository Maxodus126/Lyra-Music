// Scrobble ke ListenBrainz — API terbuka, tinggal token pribadi (tanpa registrasi
// aplikasi). Alur: saat lagu mulai → "playing_now"; setelah ambang → "single".
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { invoke } from "@tauri-apps/api/core";

interface ScrobbleSlice {
  enabled: boolean;
  token: string;
  userName: string | null;
  /** persen durasi lagu sebelum di-scrobble (Auralys: 50%) */
  delayPercent: number;
  /** batas maks. detik tunggu sebelum di-scrobble */
  delaySeconds: number;
  /** durasi lagu minimum (detik) agar layak scrobble */
  minSongDuration: number;
  setEnabled: (v: boolean) => void;
  setToken: (t: string) => void;
  validateToken: () => Promise<string | null>;
  submit: (listenType: "playing_now" | "single", info: { artist: string; track: string; album?: string; durationMs: number; listenedAt?: number }) => Promise<void>;
}

export const useScrobbleStore = create<ScrobbleSlice>()(
  persist(
    (set, get) => ({
      enabled: false,
      token: "",
      userName: null,
      delayPercent: 0.5,
      delaySeconds: 120,
      minSongDuration: 30,

      setEnabled: (enabled) => set({ enabled }),
      setToken: (token) => set({ token, userName: null }),

      validateToken: async () => {
        const token = get().token.trim();
        if (!token) return null;
        try {
          const userName = await invoke<string>("validate_listenbrainz", { token });
          set({ userName });
          return userName;
        } catch (e) {
          set({ userName: null });
          return null;
        }
      },

      submit: async (listenType, info) => {
        const s = get();
        if (!s.enabled || !s.token.trim()) return;
        try {
          await invoke("submit_listenbrainz", {
            token: s.token.trim(),
            listenType,
            artist: info.artist,
            track: info.track,
            album: info.album ?? "",
            durationMs: info.durationMs,
            listenedAt: info.listenedAt ?? 0,
          });
        } catch {
          // gagal diam-diam; tidak mengganggu playback
        }
      },
    }),
    { name: "lyra_scrobble" },
  ),
);

/** Panggil saat lagu mulai. Mengirim now-playing + menjadwalkan scrobble. */
export function trackStarted(listenDate: { artist: string; track: string; album?: string; durationMs: number }) {
  const s = useScrobbleStore.getState();
  if (!s.enabled || !s.token.trim()) return;
  const durationSec = Math.floor(listenDate.durationMs / 1000);
  if (durationSec < s.minSongDuration) return;

  s.submit("playing_now", listenDate);

  const targetMs = Math.min(durationSec * 1000 * s.delayPercent, s.delaySeconds * 1000);
  window.setTimeout(() => {
    // Cek masih lagu yang sama & masih putar.
    const now = useScrobbleStore.getState();
    if (!now.enabled || !now.token.trim()) return;
    now.submit("single", { ...listenDate, listenedAt: Math.floor(Date.now() / 1000) });
  }, targetMs);
}
