// Listen Together (LAN) — sinkronisasi playback antar-PC di WiFi/hotspot sama.
// Model UDP broadcast: HOST mengirim state secara periodik; TAMU menerima dan
// mencerminkan (mengikuti host). Tanpa server eksternal.
import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { usePlayerStore } from "../../player/store/playerStore";
import { useLibraryStore } from "../../library/store/libraryStore";

type Role = "host" | "guest" | null;

interface ListenSlice {
  role: Role;
  ip: string | null;
  connected: boolean;
  lastFrom: string | null;
  startHost: () => Promise<void>;
  startGuest: () => Promise<void>;
  stop: () => void;
  sendState: () => void;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

let hostInterval: number | null = null;
let remoteTs = 0;
let listenerReady = false;

function resolveTrack(id: string, title: string, artists: string) {
  const tracks = useLibraryStore.getState().tracks;
  return (
    tracks.find((t) => t.id === id) ??
    tracks.find((t) => norm(t.title) === norm(title) && norm(t.artists || "") === norm(artists))
  );
}

async function ensureListener() {
  if (listenerReady) return;
  listenerReady = true;
  await listen("lt-message", (e) => {
    let m: any;
    try {
      m = typeof e.payload === "string" ? JSON.parse(e.payload) : e.payload;
    } catch {
      return;
    }
    if (m?.type === "state") applyRemote(m);
  });
}

function applyRemote(state: { id?: string; title?: string; artists?: string; pos?: number; playing?: boolean; vol?: number; ts?: number }) {
  if (!state.ts || state.ts < remoteTs) return;
  remoteTs = state.ts;
  const player = usePlayerStore.getState();

  if (state.id || state.title) {
    const t = resolveTrack(state.id ?? "", state.title ?? "", state.artists ?? "");
    if (t && player.currentTrack?.id !== t.id) {
      player.playTrack(t, useLibraryStore.getState().tracks);
    }
  }

  if (typeof state.pos === "number" && Math.abs(state.pos - player.positionMs) > 3000) {
    player.seek(state.pos);
  }
  if (typeof state.playing === "boolean") {
    if (state.playing && player.status !== "playing") player.toggle();
    else if (!state.playing && player.status === "playing") player.toggle();
  }
  if (typeof state.vol === "number" && Math.abs(state.vol - player.volume) > 0.05) {
    player.setVolume(state.vol);
  }
}

export function buildState() {
  const p = usePlayerStore.getState();
  return {
    type: "state",
    ts: Date.now(),
    id: p.currentTrack?.id ?? "",
    title: p.currentTrack?.title ?? "",
    artists: p.currentTrack?.artists ?? "",
    pos: p.positionMs,
    playing: p.status === "playing",
    vol: p.volume,
  };
}

export const useListenStore = create<ListenSlice>()((set, get) => ({
  role: null,
  ip: null,
  connected: false,
  lastFrom: null,

  startHost: async () => {
    try {
      const ip = await invoke<string>("lt_host_bind");
      await ensureListener();
      set({ connected: true });
      if (hostInterval) window.clearInterval(hostInterval);
      hostInterval = window.setInterval(() => get().sendState(), 1000);
      set({ role: "host", ip, lastFrom: `host @ ${ip}` });
    } catch (e) {
      console.error("host start gagal", e);
    }
  },

  startGuest: async () => {
    try {
      await invoke("lt_guest_listen");
      await ensureListener();
      set({ role: "guest", connected: true, lastFrom: "mendengar broadcast LAN…" });
    } catch (e) {
      console.error("guest listen gagal", e);
    }
  },

  stop: () => {
    invoke("lt_stop").catch(() => {});
    if (hostInterval) window.clearInterval(hostInterval);
    hostInterval = null;
    set({ role: null, connected: false, ip: null, lastFrom: null });
  },

  sendState: () => {
    if (get().role !== "host") return;
    invoke("lt_send", { msg: JSON.stringify(buildState()) }).catch(() => {});
  },
}));
