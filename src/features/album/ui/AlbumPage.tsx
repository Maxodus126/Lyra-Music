import { PlayRegular, BackRegular, AlbumRegular } from "@mingcute/react/core-regular";
import { Modal } from "../../../shared/ui/Modal";
import { usePlayerStore } from "../../player/store/playerStore";
import type { AlbumGroup } from "../lib/albumGroup";

const fmtDur = (ms?: number) => {
  if (!ms) return "—";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

export function AlbumPage({ group, onClose }: { group: AlbumGroup; onClose: () => void }) {
  const playTrack = usePlayerStore((s) => s.playTrack);
  const { tracks } = group;

  return (
    <Modal onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <button className="ly-icon-btn" onClick={onClose} aria-label="Tutup">
          <BackRegular size={18} />
        </button>
        <span style={{ fontSize: 15, fontWeight: 600 }}>Album</span>
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: "var(--radius-lg)",
            flexShrink: 0,
            background: "var(--bg-elevated)",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {group.coverUrl ? (
            <img src={group.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <AlbumRegular size={40} style={{ opacity: 0.35 }} />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {group.title}
          </h2>
          <p style={{ margin: "4px 0 0", color: "var(--text-tertiary)", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {group.artists} · {tracks.length} lagu
          </p>
          <button className="ly-btn-primary" style={{ marginTop: 10 }} onClick={() => playTrack(tracks[0], tracks)}>
            <PlayRegular size={16} /> Putar semua
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {tracks.map((t) => (
          <div
            key={t.id}
            style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: "var(--radius-lg)", background: "var(--fill-subtle)" }}
          >
            <button className="ly-icon-btn" style={{ width: 30, height: 30 }} onClick={() => playTrack(t, tracks)} aria-label="Putar">
              <PlayRegular size={16} />
            </button>
            <span style={{ flex: 1, fontSize: 13.5, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
            <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{fmtDur(t.durationMs)}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}
