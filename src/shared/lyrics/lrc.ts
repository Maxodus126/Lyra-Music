// Minimal LRC parser for synced lyrics: "[mm:ss.xx] line" (+ metadata tags).
export interface LyricLine {
  timeMs: number;
  text: string;
}

export interface Lyric {
  lines: LyricLine[];
  offsetMs: number;
  metadata: Record<string, string>;
}

const TS_RE = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const META_RE = /^\[(ti|ar|al|by|offset|re|ve):(.+)\]$/i;

export function parseLrc(raw: string): Lyric {
  const metadata: Record<string, string> = {};
  const lines: LyricLine[] = [];
  let offsetMs = 0;

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const meta = META_RE.exec(line);
    if (meta) {
      const key = meta[1].toLowerCase();
      const val = meta[2].trim();
      if (key === "offset") offsetMs = Number(val) || 0;
      else metadata[key] = val;
      continue;
    }

    let rest = line;
    let m: RegExpExecArray | null;
    TS_RE.lastIndex = 0;
    let matched = false;
    while ((m = TS_RE.exec(rest)) !== null) {
      matched = true;
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const frac = m[3] ? Number(m[3].padEnd(3, "0")) : 0;
      const timeMs = (min * 60 + sec) * 1000 + frac;
      const text = rest.slice(TS_RE.lastIndex).trim();
      lines.push({ timeMs, text });
    }
    if (!matched && rest) {
      lines.push({ timeMs: -1, text: rest });
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return { lines, offsetMs, metadata };
}

// Return the index of the active lyric line for a playback position.
// Lines with a negative timestamp (plain captions) are never "active".
export function activeLineIndex(lines: LyricLine[], positionMs: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const t = lines[mid].timeMs;
    if (t < 0) {
      lo = mid + 1; // captions live at the front; skip them
    } else if (t <= positionMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}
