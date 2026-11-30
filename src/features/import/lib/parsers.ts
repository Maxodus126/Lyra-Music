// Offline playlist import parsers — accept files exported from Spotify, Apple
// Music, TIDAL, YouTube Music, etc. (CSV / M3U / basic JSON).

export interface ImportedTrack {
  title: string;
  artists: string; // flattened display string
  album?: string;
  durationMs?: number;
  sourceId?: string;
  position: number;
}

export interface ParseResult {
  name?: string;
  tracks: ImportedTrack[];
  format: string;
}

const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[\(\[（［].*?[\)\]）］]/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function splitArtists(s: string): string {
  // Accept comma / semicolon / "&" / "feat." separators
  return s
    .split(/[,;]|\s+&\s+|\s+feat\.\s+/i)
    .map((x) => x.trim())
    .filter(Boolean)
    .join(", ");
}

/** Spotify "liked songs" / playlist export CSV columns:
    Title,Artist,Album,Duration,...  */
function parseCsv(raw: string): ImportedTrack[] {
  const lines = raw.split(/\r?\n/);
  if (lines.length === 0) return [];
  const header = lines[0].toLowerCase();
  const cols = header.split(",").map((c) => c.trim().replace(/["']/g, ""));
  const hasTitle = cols.some((c) => /title|name|track/.test(c));
  if (!hasTitle) return [];

  const col = (names: string[]) =>
    cols.findIndex((c) => names.some((n) => c === n || c.includes(n)));

  const ti = col(["title", "name", "track"]);
  const ar = col(["artist", "artists"]);
  const al = col(["album", "release"]);
  const du = col(["duration"]);

  const tracks: ImportedTrack[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(",");
    const title = parts[ti]?.trim();
    if (!title) continue;
    const artist = parts[ar]?.trim() ?? "";
    const album = al >= 0 ? parts[al]?.trim() : undefined;
    const durStr = du >= 0 ? parts[du]?.trim() : undefined;
    // Spotify duration is "3:45" or ms
    let durationMs: number | undefined;
    if (durStr) {
      if (/^\d+$/.test(durStr)) durationMs = Number(durStr);
      else {
        const m = durStr.match(/^(\d+):(\d{2})$/);
        if (m) durationMs = (Number(m[1]) * 60 + Number(m[2])) * 1000;
      }
    }
    tracks.push({ title, artists: splitArtists(artist), album, durationMs, position: tracks.length + 1 });
  }
  return tracks;
}

/** M3U / M3U8 — #EXTINF duration,artist - title or just paths. */
function parseM3u(raw: string): ImportedTrack[] {
  const tracks: ImportedTrack[] = [];
  let pendingDur: number | undefined;
  let skipNextPath = false; // #EXTINF already yielded a track; swallow the next path line
  for (const line of raw.split(/\r?\n/)) {
    const s = line.trim();
    if (!s || s.startsWith("#EXTM3U")) continue;
    if (s.startsWith("#EXTINF:")) {
      const m = s.match(/#EXTINF:([\d.]+)/);
      pendingDur = m ? Math.round(parseFloat(m[1]) * 1000) : undefined;
      const comma = s.indexOf(",");
      skipNextPath = false;
      if (comma >= 0) {
        const meta = s.slice(comma + 1);
        const dash = meta.indexOf(" - ");
        if (dash >= 0) {
          tracks.push({ artists: splitArtists(meta.slice(0, dash)), title: meta.slice(dash + 3), durationMs: pendingDur, position: tracks.length + 1 });
          skipNextPath = true;
          continue;
        }
        tracks.push({ title: meta, artists: "", durationMs: pendingDur, position: tracks.length + 1 });
        skipNextPath = true;
      }
      continue;
    }
    if (s.startsWith("#")) continue;
    // raw path/url
    if (skipNextPath) {
      skipNextPath = false;
      pendingDur = undefined;
      continue;
    }
    const file = s.split(/[\\/]/).pop() ?? s;
    const base = file.replace(/\.(mp3|flac|wav|m4a|ogg|opus|aac|webm)$/i, "");
    const dash = base.indexOf(" - ");
    if (dash >= 0) tracks.push({ artists: base.slice(0, dash), title: base.slice(dash + 3), durationMs: pendingDur, position: tracks.length + 1 });
    else tracks.push({ title: base, artists: "", durationMs: pendingDur, position: tracks.length + 1 });
    pendingDur = undefined;
  }
  return tracks;
}

/** Generic JSON export — tries common shapes (Spotify/Apple/TIDAL exports). */
function parseJson(raw: string): ImportedTrack[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const tracks: ImportedTrack[] = [];
  const arr = Array.isArray(data)
    ? data
    : (data as any)?.tracks ?? (data as any)?.playlist?.items ?? (data as any)?.items ?? [];
  for (const it of arr) {
    const item = it?.track ?? it?.item ?? it;
    const name = item?.name ?? item?.title ?? it?.title;
    if (!name) continue;
    const artistsArr = item?.artists ?? it?.artists;
    const artists = Array.isArray(artistsArr)
      ? artistsArr.map((a: any) => a?.name ?? String(a)).join(", ")
      : typeof artistsArr === "string"
        ? artistsArr
        : "";
    const dur = item?.duration_ms ?? item?.durationMs ?? it?.duration_ms;
    tracks.push({
      title: String(name),
      artists: splitArtists(artists),
      album: item?.album?.name ?? it?.album,
      durationMs: typeof dur === "number" ? dur : undefined,
      sourceId: String(item?.id ?? it?.id ?? ""),
      position: tracks.length + 1,
    });
  }
  return tracks;
}

export function parsePlaylist(raw: string, filename: string): ParseResult {
  const lower = filename.toLowerCase();
  const name = filename.replace(/\.(csv|m3u8?|json)$/i, "");
  if (lower.endsWith(".csv")) {
    return { name, tracks: parseCsv(raw), format: "CSV (Spotify/Apple export)" };
  }
  if (lower.endsWith(".m3u") || lower.endsWith(".m3u8")) {
    return { name, tracks: parseM3u(raw), format: "M3U" };
  }
  if (lower.endsWith(".json")) {
    return { name, tracks: parseJson(raw), format: "JSON" };
  }
  // fallback: sniff
  const trimmed = raw.trimStart();
  if (trimmed.startsWith("#EXTM3U") || trimmed.startsWith("#EXTINF")) {
    return { name, tracks: parseM3u(raw), format: "M3U" };
  }
  if (trimmed.startsWith("[")) {
    return { name, tracks: parseJson(raw), format: "JSON" };
  }
  return { name, tracks: parseCsv(raw), format: "CSV" };
}

export function normalizeTrackKey(title: string, artists: string): string {
  return `${norm(title)}::${norm(artists)}`;
}

export const trackTokens = (s: string) => norm(s).split(/\s+/).filter(Boolean);

/** Minimal structural shape needed for fuzzy matching. */
export interface MatchCandidate {
  id: string;
  title: string;
  artists: string;
}

/**
 * Match a remote track (Spotify/YT) to a local library track.
 * 1) exact normalized title+artists key; 2) exact normalized title.
 * `norm` strips punctuation AND parenthetical/bracket groups, so
 * "Song (Live)" matches a local "Song".
 */
export function fuzzyMatchTrack(
  source: { title: string; artists?: string },
  library: MatchCandidate[],
): MatchCandidate | null {
  if (trackTokens(source.title).length === 0) return null;

  const byKey = new Map(library.map((t) => [normalizeTrackKey(t.title, t.artists), t]));
  const exact = byKey.get(normalizeTrackKey(source.title, source.artists ?? ""));
  if (exact) return exact;

  const byTitle = new Map(library.map((t) => [normalizeTrackKey(t.title, ""), t]));
  return byTitle.get(normalizeTrackKey(source.title, "")) ?? null;
}
