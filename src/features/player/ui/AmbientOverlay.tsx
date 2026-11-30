import { useEffect, useState } from "react";
import { PlayIcon, PauseIcon } from "@solar-icons/react/linear";
import { CloseRegular } from "@mingcute/react/core-regular";

/** Ambient Mode — full-screen now-playing (ala Auralys): jam besar, aurora
    gradient dari warna cover, cover besar, transport minimal. Auto-fade. */
export function AmbientOverlay({ coverUrl, title, artists, playing, onToggle, onSeek, positionMs, durationMs, onClose }: {
  coverUrl?: string;
  title: string;
  artists: string;
  playing: boolean;
  onToggle: () => void;
  onSeek: (ms: number) => void;
  positionMs: number;
  durationMs: number;
  onClose: () => void;
}) {
  const [now, setNow] = useState(new Date());
  const [controls, setControls] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!controls) return;
    const t = setTimeout(() => setControls(false), 4000);
    return () => clearTimeout(t);
  }, [controls]);

  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const progress = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;
  const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 310, background: "#000", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: controls ? "default" : "none", overflow: "hidden" }}
      onMouseMove={() => setControls(true)}
    >
      {/* aurora gradient (dari blur cover) */}
      {coverUrl && <div style={{ position: "absolute", inset: -80, opacity: 0.45, filter: "blur(90px) saturate(1.5)", backgroundImage: `url(${coverUrl})`, backgroundSize: "cover", backgroundPosition: "center", animation: "lt-aurora 12s ease-in-out infinite alternate" }} />}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(1200px 700px at 50% 0%, transparent, rgba(0,0,0,0.7))" }} />
      <style>{`@keyframes lt-aurora { from { transform: scale(1) rotate(0deg); } to { transform: scale(1.15) rotate(6deg); } }`}</style>

      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 28, padding: 40, textAlign: "center" }}>
        {/* jam */}
        <div style={{ fontSize: 72, fontWeight: 200, letterSpacing: "0.02em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
          {hh}:{mm}
        </div>

        {/* cover */}
        <div style={{ width: "min(34vh, 320px)", aspectRatio: "1/1", borderRadius: 18, overflow: "hidden", boxShadow: "0 40px 120px rgba(0,0,0,0.7)" }}>
          {coverUrl ? <img src={coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 80, opacity: 0.3 }}>🎵</div>}
        </div>

        {/* info */}
        <div>
          <div style={{ fontSize: 22, fontWeight: 600, maxWidth: 460, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
          <div style={{ fontSize: 15, color: "rgba(255,255,255,0.6)", marginTop: 4 }}>{artists || "—"}</div>
        </div>

        {/* transport minimal */}
        <div style={{ opacity: controls ? 1 : 0, transition: "opacity 500ms", display: "flex", alignItems: "center", gap: 18 }}>
          <button onClick={onToggle} style={{ width: 60, height: 60, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.08)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }} aria-label={playing ? "Jeda" : "Putar"}>
            {playing ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
          </button>
          <button onClick={onClose} style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }} aria-label="Tutup ambient">
            <CloseRegular size={18} />
          </button>
        </div>

        {/* progress */}
        <div style={{ width: "min(70vw, 420px)", display: "flex", alignItems: "center", gap: 12, opacity: controls ? 1 : 0, transition: "opacity 500ms" }}>
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", fontVariantNumeric: "tabular-nums" }}>{fmt(positionMs)}</span>
          <input type="range" min={0} max={Math.max(durationMs, 1)} value={positionMs} onChange={(e) => onSeek(Number(e.target.value))} style={{ flex: 1, height: 3 }} />
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>{fmt(durationMs)}</span>
        </div>

        {/* progress thumbnail */}
        <div style={{ width: "min(70vw, 420px)", height: 2, background: "rgba(255,255,255,0.15)", borderRadius: 2, marginTop: -14 }}>
          <div style={{ height: "100%", width: `${progress * 100}%`, background: "#fff", borderRadius: 2 }} />
        </div>
      </div>
    </div>
  );
}
