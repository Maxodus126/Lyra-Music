// Play statistics — ringan, persistent ke localStorage. Merekam event play per
// track-start (di-panggil dari PlayerEngine.play). Menyediakan agregat untuk
// halaman Statistik (top songs / artis / streak).
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface PlayEvent {
  trackId: string;
  title: string;
  artists: string;
  ts: number; // epoch ms
}

interface StatsSlice {
  events: PlayEvent[];
  record: (e: Omit<PlayEvent, "ts">) => void;
  clear: () => void;
}

const dayKey = (ts: number) => new Date(ts).toISOString().slice(0, 10);

export const useStatsStore = create<StatsSlice>()(
  persist(
    (set, get) => ({
      events: [],
      record: (e) => {
        const events = get().events;
        // Kap: simpan maks 2000 event terakhir.
        events.push({ ...e, ts: Date.now() });
        set({ events: events.length > 2000 ? events.slice(events.length - 2000) : events });
      },
      clear: () => set({ events: [] }),
    }),
    { name: "lyra_stats" },
  ),
);

export function topSongs(events: PlayEvent[], limit = 10): { title: string; artists: string; count: number }[] {
  const m = new Map<string, { title: string; artists: string; count: number }>();
  for (const e of events) {
    const cur = m.get(e.trackId);
    if (cur) cur.count++;
    else m.set(e.trackId, { title: e.title, artists: e.artists, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

export function topArtists(events: PlayEvent[], limit = 8): { artist: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of events) {
    if (!e.artists) continue;
    m.set(e.artists, (m.get(e.artists) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([artist, count]) => ({ artist, count }));
}

export interface Streak {
  current: number;
  longest: number;
  totalDays: number;
}

export function streak(events: PlayEvent[]): Streak {
  const days = new Set(events.map((e) => dayKey(e.ts)));
  if (days.size === 0) return { current: 0, longest: 0, totalDays: 0 };
  const sorted = [...days].sort();
  const today = dayKey(Date.now());
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  // Longest run
  let longest = 1, run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const a = new Date(sorted[i - 1]).getTime();
    const b = new Date(sorted[i]).getTime();
    run = b - a === 86400000 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  // Current (allow today or yesterday; streak breaks if yesterday missed and no play today)
  let current = 0;
  let cursor = days.has(today) ? today : days.has(yesterday) ? yesterday : null;
  if (cursor) {
    const set = new Set(sorted);
    while (set.has(cursor)) {
      current++;
      cursor = new Date(new Date(cursor).getTime() - 86400000).toISOString().slice(0, 10);
    }
  }
  return { current, longest, totalDays: days.size };
}
