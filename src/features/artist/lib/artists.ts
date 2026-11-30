import type { Track } from "../../../shared/types/track";

export function extractArtists(artists: string): string[] {
  return artists.split(",").map((s) => s.trim()).filter(Boolean);
}

export function distinctArtists(tracks: Track[]): string[] {
  const set = new Set<string>();
  for (const t of tracks) for (const a of extractArtists(t.artists)) set.add(a);
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
