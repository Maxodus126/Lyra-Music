import type { Track } from "../../../shared/types/track";

export interface AlbumGroup {
  key: string;
  title: string;
  coverUrl?: string;
  artists: string;
  tracks: Track[];
}

function longestCommonPrefix(strings: string[]): string {
  let prefix = strings[0] ?? "";
  for (const s of strings.slice(1)) {
    while (prefix && !s.toLowerCase().startsWith(prefix.toLowerCase())) {
      prefix = prefix.slice(0, -1);
    }
    if (!prefix) break;
  }
  return prefix.trim();
}

// Tracks carry no album metadata; group by shared cover + artists.
export function groupAlbums(tracks: Track[]): AlbumGroup[] {
  const byKey = new Map<string, Track[]>();
  for (const t of tracks) {
    const key = `${t.coverUrl ?? ""}\u0000${t.artists}`;
    const arr = byKey.get(key) ?? [];
    arr.push(t);
    byKey.set(key, arr);
  }

  const groups: AlbumGroup[] = [];
  for (const [key, arr] of byKey) {
    const sorted = [...arr].sort((a, b) => a.title.localeCompare(b.title));
    const prefix = longestCommonPrefix(sorted.map((t) => t.title));
    groups.push({
      key,
      title: prefix || sorted[0].title,
      coverUrl: sorted[0].coverUrl,
      artists: sorted[0].artists,
      tracks: sorted,
    });
  }
  return groups;
}
