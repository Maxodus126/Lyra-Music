// Client-side Track shape (mirrors Liner client model).
export interface Track {
  id: string;
  title: string;
  artists: string; // flattened, display-joined
  durationMs: number;
  coverUrl?: string;
  url: string; // local media URL (lyra-local://)
}

// DTO returned by Rust commands.
export interface TrackEntry {
  id: string;
  title: string;
  artists: string;
  duration_ms: number;
  cover_url: string | null;
  url: string;
}

export function toClientTrack(e: TrackEntry): Track {
  return {
    id: e.id,
    title: e.title,
    artists: e.artists,
    durationMs: e.duration_ms,
    coverUrl: e.cover_url ?? undefined,
    url: e.url,
  };
}
