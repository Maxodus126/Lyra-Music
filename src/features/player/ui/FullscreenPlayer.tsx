import { useMemo, useRef, useState } from "react";
import {
  PlayIcon, PauseIcon, SkipNextIcon, SkipPreviousIcon,
  ShuffleIcon, RepeatIcon, RepeatOneIcon,
  VolumeLoudIcon, VolumeSmallIcon, VolumeCrossIcon, EqualIcon,
} from "@solar-icons/react/linear";
import { usePlayerStore } from "../store/playerStore";
import { useNavStore } from "../../../shared/nav/store";
import { invoke } from "@tauri-apps/api/core";
import { useLyricsStore } from "../../lyrics/store/lyricsStore";
import { useTranslateStore } from "../../lyrics/store/translateStore";
import { ttmlToLrc } from "../../lyrics/lib/ttml";
import { activeLineIndex } from "../../../shared/lyrics/lrc";
import { AmbientVisualizer } from "../../../shared/effects/AmbientVisualizer";
import { Equalizer } from "./Equalizer";
import { MoonRegular, PlanetRegular } from "@mingcute/react/core-regular";

const fmt = (ms: number) => {
  if (!ms) return "0:00";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Fullscreen player overlay with cover art + synced karaoke lyrics. */
export function FullscreenPlayer() {
  const { currentTrack, status, toggle, seek, next, prev, toggleShuffle, cycleRepeat, setVolume, positionMs, durationMs, shuffle, repeat, volume, sleepEndsAt, setSleepTimer } = usePlayerStore();
  const closeFullscreen = useNavStore((s) => s.closeFullscreen);
  const getLyrics = useLyricsStore((s) => s.getLyrics);
  const cache = useTranslateStore((s) => s.cache);
  const busy = useTranslateStore((s) => s.busy);
  const translate = useTranslateStore((s) => s.translate);
  const [eqOpen, setEqOpen] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [showTL, setShowTL] = useState(false);
  const [lyricsBusy, setLyricsBusy] = useState(false);
  const lastVol = useRef(1); // restore level when unmuting

  const fetchBetterLyrics = async () => {
    if (!currentTrack || lyricsBusy) return;
    setLyricsBusy(true);
    try {
      const ttml = await invoke<string>("fetch_betterlyrics", {
        title: currentTrack.title,
        artist: currentTrack.artists || "",
        duration: Math.floor(currentTrack.durationMs / 1000), // endpoint pakai detik
      });
      useLyricsStore.getState().setLyrics(currentTrack.id, ttmlToLrc(ttml));
    } catch {
      /* tidak ada lirik */
    } finally {
      setLyricsBusy(false);
    }
  };

  const lyric = useMemo(() => (currentTrack ? getLyrics(currentTrack.id) : null), [currentTrack, getLyrics]);
  const playing = status === "playing";

  if (!currentTrack) return null;

  const tlLines = cache[currentTrack.id] ?? null;
  const tlBusy = busy[currentTrack.id] === true;

  // LRC offset shifts display time: line shows when position >= lineTime + offset.
  const active = lyric ? activeLineIndex(lyric.lines, positionMs - lyric.offsetMs) : -1;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 300, background: "var(--bg-canvas)", display: "flex", flexDirection: "column" }}>
      {/* liquid-glass ambient grid + accent wash */}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(1200px 700px at 80% -15%, color-mix(in srgb, var(--accent-primary) 25%, transparent), transparent 55%), radial-gradient(900px 600px at 5% 110%, color-mix(in srgb, var(--accent-secondary) 16%, transparent), transparent 50%)", pointerEvents: "none" }} />
      {/* ambient WebGL background layer */}
      <AmbientVisualizer coverUrl={currentTrack.coverUrl} />
      {/* glow backdrop from cover, if any */}
      {currentTrack.coverUrl && (
        <div style={{ position: "absolute", inset: 0, opacity: 0.35, filter: "blur(80px) saturate(1.4)", backgroundImage: `url(${currentTrack.coverUrl})`, backgroundSize: "cover", backgroundPosition: "center", pointerEvents: "none" }} />
      )}

      <div style={{ position: "relative", display: "flex", alignItems: "center", padding: "8px 20px" }}>
        <button className="ly-btn-ghost" onClick={closeFullscreen}>← Tutup</button>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>Lyra</span>
        <button className={`ly-icon-btn ${eqOpen ? "ly-icon-btn--active" : ""}`} onClick={() => setEqOpen((o) => !o)} aria-label="Equalizer" title="Equalizer" style={{ marginLeft: 8 }}>
          <EqualIcon size={18} />
        </button>
        <button className="ly-icon-btn" onClick={() => useNavStore.getState().openAmbient()} aria-label="Mode ambient" title="Mode ambient" style={{ marginLeft: 8 }}>
          <PlanetRegular size={16} />
        </button>
      </div>

      {/* Keep Equalizer mounted (display:none) so its AudioContext graph is
          built once; unmounting/remounting would try to wrap the same <audio>
          element again and fail, silently disabling the EQ. */}
      <div style={{ position: "relative", margin: "0 20px 12px", padding: 16, background: "rgba(20,20,30,0.7)", backdropFilter: "blur(20px)", borderRadius: "var(--radius-lg)", border: "1px solid var(--border-secondary)", display: eqOpen ? undefined : "none" }}>
        <Equalizer />
      </div>

      <div style={{ position: "relative", flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "center", padding: "0 56px", gap: 48, minHeight: 0 }}>
        {/* left: cover art */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div style={{ width: "min(44vh, 460px)", aspectRatio: "1/1", borderRadius: 20, background: "var(--bg-elevated)", overflow: "hidden", boxShadow: "0 40px 120px rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {currentTrack.coverUrl ? (
              <img src={currentTrack.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} draggable={false} />
            ) : (
              <span style={{ fontSize: 80, opacity: 0.3 }}>🎵</span>
            )}
          </div>
        </div>

        {/* right: title + lyrics + timeline + controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18, minHeight: 0 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentTrack.title}</h1>
            <p style={{ margin: "4px 0 0", color: "var(--text-secondary)", fontSize: 15 }}>{currentTrack.artists || "—"}</p>
          </div>

          <div style={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", flexDirection: "column", justifyContent: "center" }}>
            {!lyric || lyric.lines.length === 0 ? (
              <p style={{ color: "var(--text-tertiary)" }}>Belum ada lirik untuk track ini.</p>
            ) : (
              <>
                {lyric.lines.map((line, i) => (
                  <div key={i}>
                    <p
                      style={{
                        margin: "3px 0", fontSize: i === active ? 26 : 17, fontWeight: i === active ? 700 : 400,
                        color: i === active ? "var(--text-primary)" : "var(--text-tertiary)",
                        transition: "font-size 200ms, color 200ms",
                      }}
                    >
                      {line.text || " "}
                    </p>
                    {showTL && tlLines && tlLines[i] && tlLines[i] !== line.text && (
                      <p style={{ margin: "-2px 0 6px", fontSize: 15, color: "var(--text-secondary)", opacity: i === active ? 1 : 0.6 }}>
                        {tlLines[i]}
                      </p>
                    )}
                  </div>
                ))}
                <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <button className="ly-btn-ghost" style={{ height: 30, fontSize: 12 }} onClick={() => { if (showTL && tlLines) { setShowTL(false); return; } setShowTL(true); if (!tlLines) translate(currentTrack.id, lyric.lines.map((l) => l.text)); }}>
                    {tlBusy ? "Menerjemahkan…" : showTL && tlLines ? "Sembunyikan terjemahan" : "Terjemahkan"}
                  </button>
                  <button className="ly-btn-ghost" style={{ height: 30, fontSize: 12 }} onClick={fetchBetterLyrics} disabled={lyricsBusy}>
                    {lyricsBusy ? "Mencari…" : "Cari lirik dari internet"}
                  </button>
                  <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>Google • gratis</span>
                </div>
              </>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12 }}>
            <span style={{ color: "var(--text-tertiary)" }}>{fmt(positionMs)}</span>
            <input type="range" min={0} max={Math.max(durationMs, 1)} value={positionMs} onChange={(e) => seek(Number(e.target.value))} style={{ flex: 1, height: 4 }} />
            <span style={{ color: "var(--text-tertiary)" }}>{fmt(durationMs)}</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button className={`ly-icon-btn ${shuffle ? "ly-icon-btn--active" : ""}`} style={{ width: 36, height: 36 }} onClick={toggleShuffle} aria-label="Acak" title="Acak (S)"><ShuffleIcon size={20} /></button>
            <button className="ly-icon-btn" style={{ width: 36, height: 36 }} onClick={prev} aria-label="Sebelumnya"><SkipPreviousIcon size={22} /></button>
            <button className="ly-btn-primary" style={{ borderRadius: "50%", width: 52, height: 52, padding: 0 }} onClick={toggle} aria-label={playing ? "Jeda" : "Putar"}>
              {playing ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
            </button>
            <button className="ly-icon-btn" style={{ width: 36, height: 36 }} onClick={next} aria-label="Berikutnya"><SkipNextIcon size={22} /></button>
            <button className={`ly-icon-btn ${repeat !== "off" ? "ly-icon-btn--active" : ""}`} style={{ width: 36, height: 36 }} onClick={cycleRepeat} aria-label="Ulangi" title="Ulangi (R)">
              {repeat === "one" ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} />}
            </button>
            <div style={{ flex: 1 }} />
            <button
              className="ly-icon-btn"
              style={{ width: 36, height: 36 }}
              aria-label={volume === 0 ? "Nyala suara" : "Bisukan"}
              onClick={() => {
                if (volume > 0) lastVol.current = volume;
                setVolume(volume === 0 ? lastVol.current : 0);
              }}
            >
              {volume === 0 ? <VolumeCrossIcon size={20} /> : volume < 0.4 ? <VolumeSmallIcon size={20} /> : <VolumeLoudIcon size={20} />}
            </button>
            <input type="range" min={0} max={1} step={0.02} value={volume} onChange={(e) => { if (Number(e.target.value) > 0) lastVol.current = Number(e.target.value); setVolume(Number(e.target.value)); }} style={{ width: 100 }} />
            <div style={{ position: "relative" }}>
              <button className={`ly-icon-btn ${sleepEndsAt ? "ly-icon-btn--active" : ""}`} style={{ width: 36, height: 36 }} onClick={() => setSleepOpen((o) => !o)} aria-label="Sleep timer" title="Sleep timer">
                <MoonRegular size={20} />
              </button>
              {sleepOpen && (
                <>
                  <div style={{ position: "fixed", inset: 0, zIndex: 95 }} onClick={() => setSleepOpen(false)} />
                  <div style={{ position: "absolute", right: 0, bottom: 44, zIndex: 96, background: "var(--bg-panel)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-lg)", padding: 8, minWidth: 180, boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}>
                    {sleepEndsAt && (
                      <div style={{ padding: "6px 10px 8px", fontSize: 12, color: "var(--text-tertiary)" }}>
                        Akan berhenti dalam {Math.max(1, Math.ceil((sleepEndsAt - Date.now()) / 60000))} mnt
                      </div>
                    )}
                    {[5, 15, 30, 60].map((m) => (
                      <button key={m} onClick={() => { setSleepTimer(m); setSleepOpen(false); }} style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: "var(--radius-md)", fontSize: 13 }}>
                        {m} menit
                      </button>
                    ))}
                    <button onClick={() => { setSleepTimer(null); setSleepOpen(false); }} style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: "var(--radius-md)", fontSize: 13, color: "var(--text-tertiary)" }}>
                      Batal
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
