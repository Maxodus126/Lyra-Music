import { useEffect } from "react";
import { PlusRegular, PlayRegular } from "@mingcute/react/core-regular";
import { useLibraryStore } from "../store/libraryStore";
import { usePlayerStore } from "../../player/store/playerStore";

const fmtDuration = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Recently added — newest-first (Rust appends in import order). */
export function RecentlyAddedPage() {
  const { tracks, importing, importTracks } = useLibraryStore();
  const playTrack = usePlayerStore((s) => s.playTrack);

  useEffect(() => {
    useLibraryStore.getState().refresh();
  }, []);

  const ordered = [...tracks].reverse();

  if (tracks.length === 0) {
    return (
      <div style={{ padding: "20px 24px 32px", maxWidth: 1100 }}>
        <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700 }}>Baru Ditambahkan</h1>
        <div style={{ textAlign: "center", padding: 80, color: "var(--text-tertiary)" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🎵</div>
          <p>Belum ada track.</p>
          <p style={{ fontSize: 13, marginBottom: 20 }}>Impor file audio dari komputer kamu untuk memulai.</p>
          <button className="ly-btn-primary" onClick={() => importTracks()} disabled={importing}>
            <PlusRegular size={16} /> {importing ? "Mengimpor…" : "Impor audio"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "20px 24px 32px", maxWidth: 1100 }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700 }}>Baru Ditambahkan</h1>
      <p style={{ margin: "0 0 20px", color: "var(--text-tertiary)", fontSize: 13 }}>{tracks.length} track lokal</p>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {ordered.map((t) => (
          <div
            key={t.id}
            className="ly-card"
            style={{ display: "flex", alignItems: "center", gap: 12, padding: 8, cursor: "pointer", transition: "background 150ms" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-subtle)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            onClick={() => playTrack(t, tracks)}
          >
            <div style={{ width: 48, height: 48, borderRadius: "var(--radius-control)", background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
              {t.coverUrl ? <img src={t.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} draggable={false} /> : <span style={{ fontSize: 20, opacity: 0.35 }}>🎵</span>}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</div>
              <div style={{ fontSize: 12, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.artists || "—"}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
              <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{fmtDuration(t.durationMs)}</span>
              <button className="ly-icon-btn" aria-label="Putar" onClick={(e) => { e.stopPropagation(); playTrack(t, tracks); }}>
                <PlayRegular size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
