// PlayerEngine — owns the single HTMLAudioElement and drives the store.
// UI never touches <audio> internals directly.
import { setCommandDispatcher, usePlayerStore, type PlayerCommand } from "../store/playerStore";
import type { Track } from "../../../shared/types/track";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useStatsStore } from "../../library/store/statsStore";
import { trackStarted } from "../../library/store/scrobbleStore";
import { useToastStore } from "../../../shared/ui/toast";

function shuffledIndices(count: number): number[] {
  const idx = Array.from({ length: count }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

class PlayerEngine {
  readonly audio: HTMLAudioElement;
  private order: number[] = []; // current play order (respects shuffle)
  private lastSaveAt = 0;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = "auto";

    this.audio.addEventListener("playing", () => this.setStatus("playing"));
    this.audio.addEventListener("error", () => {
      this.setStatus("paused");
      useToastStore.getState().show(
        `Gagal memutar audio: ${this.audio.src || "(kosong)"}`,
        "error",
      );
    });
    this.audio.addEventListener("pause", () => {
      if (this.audio.ended) this.handleEnded();
      else this.setStatus("paused");
    });
    this.audio.addEventListener("waiting", () => this.setStatus("buffering"));
    this.audio.addEventListener("timeupdate", () => {
      const now = Date.now();
      const pos = Math.round(this.audio.currentTime * 1000);
      usePlayerStore.setState({
        positionMs: pos,
        durationMs: Math.round((this.audio.duration || 0) * 1000),
      });
      // Throttled resume-position persistence (every 5s).
      const trackId = usePlayerStore.getState().currentTrack?.id;
      if (trackId && now - this.lastSaveAt > 5000) {
        this.lastSaveAt = now;
        usePlayerStore.getState().setResumePosition(trackId, pos);
      }
    });
    this.audio.addEventListener("ended", () => this.handleEnded());

    setCommandDispatcher((cmd) => this.dispatch(cmd));

    // Sleep timer — pause playback when the deadline passes.
    setInterval(() => {
      const { sleepEndsAt } = usePlayerStore.getState();
      if (sleepEndsAt && Date.now() >= sleepEndsAt) {
        usePlayerStore.getState().setSleepTimer(null);
        this.audio.pause();
      }
    }, 1000);

    // Global media shortcuts from the backend (Windows media keys).
    listen<string>("media-shortcut", (e) => {
      switch (e.payload) {
        case "play-pause":
          this.audio.paused ? this.audio.play().catch(() => {}) : this.audio.pause();
          break;
        case "next":
          this.step(1);
          break;
        case "prev":
          this.step(-1);
          break;
      }
    }).catch(() => {});
  }

  private setStatus(status: "playing" | "paused" | "buffering" | "idle") {
    usePlayerStore.setState({ status });
    // Mirror playback state to the backend (sleep-blocker / OS integration).
    invoke("set_playback_active", { active: status === "playing" }).catch(() => {});
  }

  private rebuildOrder() {
    const { queue, shuffle } = usePlayerStore.getState();
    this.order = shuffle ? shuffledIndices(queue.length) : queue.map((_, i) => i);
  }

  private trackAt(orderPos: number): Track | null {
    const { queue } = usePlayerStore.getState();
    const qIndex = this.order[orderPos];
    return qIndex == null ? null : (queue[qIndex] ?? null);
  }

  private play(track: Track) {
    const state = usePlayerStore.getState();
    // Record a play event for stats (streak / top charts).
    useStatsStore.getState().record({
      trackId: track.id,
      title: track.title,
      artists: track.artists || "",
    });
    // Scrobble ke ListenBrainz (if enabled).
    trackStarted({ artist: track.artists || "", track: track.title, durationMs: track.durationMs });
    if (track.url !== this.audio.src) {
      this.audio.src = track.url;
    }
    this.audio.playbackRate = state.speed;
    this.audio.volume = state.volume;
    // Resume last remembered position if we have one (>0 and not near end).
    const saved = state.resumePositionMs[track.id];
    const total = state.durationMs || track.durationMs || 0;
    if (saved && saved > 1000 && (!total || saved < total - 2000)) {
      this.audio.currentTime = saved / 1000;
    }
    this.audio.play().catch(() => {});
  }

  private handleEnded() {
    const { repeat } = usePlayerStore.getState();
    if (repeat === "one") {
      this.audio.currentTime = 0;
      this.audio.play().catch(() => {});
      return;
    }
    this.step(1);
  }

  // Move by +1 (forward) or -1 (back). At end: stop or repeat-all.
  private step(delta: number) {
    const { repeat, currentTrack } = usePlayerStore.getState();
    if (!currentTrack) return;
    const pos = this.order.indexOf(usePlayerStore.getState().currentIndex);
    let nextPos = pos + delta;
    if (nextPos < 0 || nextPos >= this.order.length) {
      if (repeat === "all") {
        nextPos = (nextPos + this.order.length) % this.order.length;
      } else {
        this.setStatus("idle");
        return;
      }
    }
    const next = this.trackAt(nextPos);
    if (!next) {
      this.setStatus("idle");
      return;
    }
    usePlayerStore.setState({ currentTrack: next, currentIndex: this.order[nextPos], status: "buffering" });
    this.play(next);
  }

  private dispatch(cmd: PlayerCommand) {
    switch (cmd.type) {
      case "PLAY_REQUESTED": {
        const q = cmd.queue ?? usePlayerStore.getState().queue;
        usePlayerStore.setState({ queue: q });
        this.rebuildOrder();
        this.play(cmd.track);
        break;
      }
      case "PAUSE_REQUESTED":
        this.audio.pause();
        break;
      case "RESUME_REQUESTED":
        this.audio.play().catch(() => {});
        break;
      case "SEEK_COMMITTED":
        this.audio.currentTime = cmd.positionMs / 1000;
        break;
      case "NEXT_REQUESTED":
        this.step(1);
        break;
      case "PREV_REQUESTED": {
        const { positionMs } = usePlayerStore.getState();
        if (positionMs > 3000) this.audio.currentTime = 0;
        else this.step(-1);
        break;
      }
      case "TOGGLE_SHUFFLE": {
        const s = usePlayerStore.getState();
        usePlayerStore.setState({ shuffle: !s.shuffle });
        this.rebuildOrder();
        break;
      }
      case "CYCLE_REPEAT": {
        const { repeat } = usePlayerStore.getState();
        const order: Array<"off" | "all" | "one"> = ["off", "all", "one"];
        const next = order[(order.indexOf(repeat) + 1) % order.length];
        usePlayerStore.setState({ repeat: next });
        break;
      }
      case "SET_VOLUME":
        usePlayerStore.setState({ volume: cmd.volume });
        this.audio.volume = cmd.volume;
        break;
      case "SET_SPEED":
        usePlayerStore.setState({ speed: cmd.speed });
        this.audio.playbackRate = cmd.speed;
        break;
      case "REMOVE_FROM_QUEUE": {
        // queue/currentIndex already updated in store; rebuild shuffled order.
        this.rebuildOrder();
        break;
      }
      case "CLEAR_QUEUE": {
        this.order = [];
        this.audio.pause();
        this.audio.removeAttribute("src");
        this.audio.load();
        break;
      }
    }
  }
}

let engine: PlayerEngine;
export function getPlayerEngine(): PlayerEngine {
  if (!engine) engine = new PlayerEngine();
  return engine;
}

/** The underlying <audio> element — used by the Web Audio equalizer. */
export function getAudioElement(): HTMLAudioElement | null {
  return engine ? engine.audio : null;
}
