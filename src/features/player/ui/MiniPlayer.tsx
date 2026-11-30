import { useRef, useState } from "react";
import {
  PlayIcon,
  PauseIcon,
  SkipNextIcon,
  SkipPreviousIcon,
  ShuffleIcon,
  RepeatIcon,
  RepeatOneIcon,
  VolumeLoudIcon,
  VolumeSmallIcon,
  VolumeCrossIcon,
  MaximizeSquare3Icon,
  SidebarMinimalisticIcon,
} from "@solar-icons/react/linear";
import { HeartFilled } from "@mingcute/react/core-filled";
import { HeartRegular } from "@mingcute/react/core-regular";
import { Music2Regular } from "@mingcute/react/core-regular";
import { usePlayerStore } from "../store/playerStore";
import { useNavStore } from "../../../shared/nav/store";
import { useLibraryStore } from "../../library/store/libraryStore";
import { extractArtists } from "../../artist/lib/artists";
import { Tooltip } from "../../../shared/ui/Tooltip";

const fmt = (ms: number) => {
  if (!ms) return "0:00";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Embedded mini player — premium glass bar, centerpiece of the shell. */
export function MiniPlayer() {
  const {
    currentTrack, status, toggle, seek, next, prev,
    toggleShuffle, cycleRepeat, setVolume, positionMs, durationMs,
    shuffle, repeat, volume,
  } = usePlayerStore();
  const { toggleQueue } = useNavStore();
  const { toggleLike, isLiked } = useLibraryStore();
  const tracks = useLibraryStore((s) => s.tracks);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [showVolume, setShowVolume] = useState(false);
  const lastVol = useRef(1); // restore level when unmuting

  if (!currentTrack) return null;

  const playing = status === "playing";
  const liked = isLiked(currentTrack.id);
  const progress = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;

  const startRadio = () => {
    if (!currentTrack) return;
    const artists = extractArtists(currentTrack.artists).map((a) => a.toLowerCase());
    const related = tracks.filter((t) =>
      extractArtists(t.artists).some((a) => artists.includes(a.toLowerCase())),
    );
    if (related.length === 0) return;
    // Keep any existing queue, append radio tracks not already queued.
    const { queue } = usePlayerStore.getState();
    const merged = [...queue, ...related.filter((t) => !queue.some((q) => q.id === t.id))];
    playTrack(related[0], merged);
  };

  return (
    <div style={{ height: "var(--miniplayer-h)", position: "relative" }}>
      <div className="ly-shell-panel ly-glass" style={{ position: "absolute", inset: 0, borderRadius: "var(--radius-xl)", overflow: "hidden" }}>
        {/* Horizon mini-player progress line (2dp, top) */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: "var(--text-primary)", opacity: 0.2 }} />
        <div style={{ position: "absolute", top: 0, left: 0, height: 2, width: `${progress * 100}%`, background: "var(--accent-primary)", transition: "width 300ms ease" }} />

        <div style={{ position: "relative", height: "100%", display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1.2fr)", alignItems: "center", padding: "0 10px" }}>
          {/* left: cover + title/artist */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, paddingLeft: 12, minWidth: 0 }}>
            <div style={{ position: "relative", width: 46, height: 46, flexShrink: 0 }}>
              <div className={playing ? "ly-cover-spin" : ""} style={{ width: 46, height: 46, borderRadius: "50%", border: "1px solid var(--border-secondary)", background: "var(--bg-elevated)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {currentTrack.coverUrl ? (
                  <img src={currentTrack.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} draggable={false} />
                ) : (
                  <span style={{ fontSize: 20, opacity: 0.4 }}>🎵</span>
                )}
              </div>
              {playing && (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 2, color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,0.7)", pointerEvents: "none" }}>
                  <span className="ly-eqbar" /><span className="ly-eqbar" /><span className="ly-eqbar" />
                </div>
              )}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {currentTrack.title}
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {currentTrack.artists || "—"}
              </div>
            </div>
            <Tooltip content={liked ? "Hapus dari Disimpan" : "Simpan ke Disimpan"} side="top"><button className="ly-icon-btn" style={{ color: liked ? "var(--accent-primary)" : "var(--text-secondary)" }} onClick={() => toggleLike(currentTrack.id)} aria-label="Suka">
              {liked ? <HeartFilled size={18} /> : <HeartRegular size={18} />}
            </button></Tooltip>
          </div>

          {/* center: transport */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minWidth: 0 }}>
            <Tooltip content="Sebelumnya (←)" side="top"><button className="ly-icon-btn" onClick={prev} aria-label="Sebelumnya"><SkipPreviousIcon size={18} /></button></Tooltip>
            <Tooltip content={playing ? "Jeda (Spasi)" : "Putar (Spasi)"} side="top"><button className="ly-btn-primary" style={{ borderRadius: "50%", width: 38, height: 38, padding: 0 }} onClick={toggle} aria-label={playing ? "Jeda" : "Putar"}>
              {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            </button></Tooltip>
            <Tooltip content="Berikutnya (→)" side="top"><button className="ly-icon-btn" onClick={next} aria-label="Berikutnya"><SkipNextIcon size={18} /></button></Tooltip>
          </div>

          {/* right: shuffle/repeat/volume/fullscreen/queue/radio */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4, paddingRight: 8 }}>
            <div style={{ display: "flex", gap: 2, background: "var(--bg-toolbox)", borderRadius: "var(--radius-md)", padding: 3 }}>
              <Tooltip content={shuffle ? "Acak aktif" : "Acak (S)"} side="top"><button className={`ly-icon-btn ${shuffle ? "ly-icon-btn--active" : ""}`} onClick={toggleShuffle} aria-label="Acak"><ShuffleIcon size={18} /></button></Tooltip>
              <Tooltip content={repeat !== "off" ? "Ulangi aktif" : "Ulangi (R)"} side="top"><button className={`ly-icon-btn ${repeat !== "off" ? "ly-icon-btn--active" : ""}`} onClick={cycleRepeat} aria-label="Ulangi">{repeat === "one" ? <RepeatOneIcon size={18} /> : <RepeatIcon size={18} />}</button></Tooltip>

              <div style={{ position: "relative" }} onMouseEnter={() => setShowVolume(true)} onMouseLeave={() => setShowVolume(false)}>
                <Tooltip content={volume === 0 ? "Nyala suara" : "Bisukan"} side="top">
                <button
                  className="ly-icon-btn"
                  aria-label={volume === 0 ? "Nyala suara" : "Bisukan"}
                  onClick={() => {
                    if (volume > 0) lastVol.current = volume;
                    setVolume(volume === 0 ? lastVol.current : 0);
                  }}
                >{volume === 0 ? <VolumeCrossIcon size={18} /> : volume < 0.4 ? <VolumeSmallIcon size={18} /> : <VolumeLoudIcon size={18} />}</button>
                </Tooltip>
                {showVolume && (
                  <div style={{ position: "absolute", bottom: 46, right: -6, background: "var(--bg-panel)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-lg)", padding: "10px 8px", boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}>
                    <input
                      type="range" min={0} max={1} step={0.02}
                      value={volume} onChange={(e) => setVolume(Number(e.target.value))}
                      style={{ height: 90, writingMode: "vertical-lr", direction: "rtl" }}
                    />
                  </div>
                )}
              </div>

              <Tooltip content="Buka player fullscreen" side="top"><button className="ly-icon-btn" onClick={() => useNavStore.getState().openFullscreen()} aria-label="Buka player fullscreen"><MaximizeSquare3Icon size={18} /></button></Tooltip>
              <span style={{ width: 1, height: 16, background: "var(--border-toolbox-divider)", margin: "0 3px" }} />
              <Tooltip content="Antrean" side="top"><button className="ly-icon-btn" onClick={toggleQueue} aria-label="Antrean"><SidebarMinimalisticIcon size={18} /></button></Tooltip>
              <Tooltip content="Radio artis — sejenis artis" side="top"><button className="ly-icon-btn" onClick={startRadio} aria-label="Radio artis"><Music2Regular size={18} /></button></Tooltip>
            </div>
          </div>

          {/* timeline */}
          <div style={{ position: "absolute", bottom: 8, left: 10, right: 10, display: "flex", alignItems: "center", gap: 8, fontSize: 10.5 }}>
            <span style={{ width: 32, textAlign: "right", color: "var(--text-tertiary)" }}>{fmt(positionMs)}</span>
            <input type="range" min={0} max={Math.max(durationMs, 1)} value={positionMs} onChange={(e) => seek(Number(e.target.value))} style={{ flex: 1, height: 4 }} />
            <span style={{ width: 32, color: "var(--text-tertiary)" }}>{fmt(durationMs)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
