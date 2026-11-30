import { useMemo, useRef, useState } from "react";
import { usePlayerStore } from "../../player/store/playerStore";
import { useLyricsStore } from "../store/lyricsStore";
import { useTranslateStore } from "../store/translateStore";
import { activeLineIndex } from "../../../shared/lyrics/lrc";

const LANGS = [
  { code: "en", label: "English" },
  { code: "id", label: "Indonesia" },
  { code: "ms", label: "Melayu" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "zh-CN", label: "中文" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
];

/** Lyric pane that tracks playback position and highlights the active line.
    Lyrics can be edited and saved per track (works fully offline). */
export default function LyricsView() {
  const { currentTrack, positionMs } = usePlayerStore();
  const setLyrics = useLyricsStore((s) => s.setLyrics);
  const getLyrics = useLyricsStore((s) => s.getLyrics);
  const targetLang = useTranslateStore((s) => s.targetLang);
  const setTargetLang = useTranslateStore((s) => s.setTargetLang);
  const cache = useTranslateStore((s) => s.cache);
  const busy = useTranslateStore((s) => s.busy);
  const translate = useTranslateStore((s) => s.translate);

  const lyric = useMemo(
    () => (currentTrack ? getLyrics(currentTrack.id) : null),
    [currentTrack, getLyrics],
  );

  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (!currentTrack) return <p style={{ opacity: 0.5 }}>Pilih track untuk lihat lirik.</p>;

  const active = lyric ? activeLineIndex(lyric.lines, positionMs - lyric.offsetMs) : -1;
  const lines = lyric?.lines.map((l) => l.text) ?? [];
  const translated = cache[currentTrack.id];
  const translating = busy[currentTrack.id] === true;

  return (
    <div style={{ maxHeight: 440, overflow: "auto", padding: 8, display: "flex", flexDirection: "column", gap: 8 }}>
      {!lyric || lyric.lines.length === 0 ? (
        <p style={{ opacity: 0.5 }}>Belum ada lirik untuk track ini.</p>
      ) : (
        <div>
          {lyric.lines.map((line, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ margin: "2px 0", opacity: i === active ? 1 : 0.45, fontWeight: i === active ? 700 : 400 }}>
                {line.text || " "}
              </p>
              {translated && translated[i] && translated[i] !== line.text && (
                <p style={{ margin: "0 0 2px", fontSize: 12, color: "var(--text-tertiary)", opacity: i === active ? 1 : 0.5 }}>
                  {translated[i]}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Translate controls */}
      {lyric && lyric.lines.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid var(--border-primary)", paddingTop: 8, flexWrap: "wrap" }}>
          <button className="ly-btn-ghost" style={{ height: 30, fontSize: 12 }} disabled={translating} onClick={() => translate(currentTrack.id, lines)}>
            {translating ? "Menerjemahkan…" : translated ? "Terjemahkan ulang" : "Terjemahkan"}
          </button>
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            style={{ height: 30, fontSize: 12, padding: "0 8px", background: "var(--bg-toolbox)", borderRadius: "var(--radius-md)" }}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          {translated && (
            <button className="ly-link-btn" style={{ marginLeft: "auto" }} onClick={() => useTranslateStore.getState().reset(currentTrack.id)}>Reset</button>
          )}
        </div>
      )}

      <div style={{ borderTop: "1px solid var(--border-primary)", paddingTop: 6, fontSize: 11, color: "var(--text-tertiary)" }}>
        {editing
          ? `${lyric?.lines.length ?? 0} baris`
          : lyric && lyric.lines.length > 0
            ? `${lyric.lines.length} baris · ${currentTrack.title}`
            : ""}
      </div>
      <textarea
        ref={textareaRef}
        value={editing ? raw : ""}
        onChange={(e) => setRaw(e.target.value)}
        placeholder="Paste LRC… [mm:ss.xx] baris lirik"
        style={{
          width: "100%",
          minHeight: 110,
          padding: 8,
          borderRadius: "var(--radius-lg)",
          border: editing ? "1px solid var(--accent-primary)" : "1px solid var(--border-secondary)",
          background: "var(--bg-surface)",
          color: "var(--text-primary)",
          fontFamily: "monospace",
          fontSize: 12,
          resize: "vertical",
          outline: "none",
        }}
        onFocus={() => setEditing(true)}
        onBlur={() => setEditing(false)}
      />
      {editing && raw.trim() && (
        <button
          className="ly-btn-primary"
          style={{ marginTop: 8, fontSize: 12 }}
          onClick={() => {
            setLyrics(currentTrack.id, raw);
            setEditing(false);
          }}
        >
          Simpan lirik
        </button>
      )}
    </div>
  );
}
