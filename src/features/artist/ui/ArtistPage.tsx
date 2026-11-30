import { useMemo } from "react";
import { PlayRegular, BackRegular, User2Regular } from "@mingcute/react/core-regular";
import { Modal } from "../../../shared/ui/Modal";
import { useLibraryStore } from "../../library/store/libraryStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { extractArtists } from "../lib/artists";

const fmtDur = (ms?: number) => {
  if (!ms) return "—";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

export function ArtistPage({ artist, onClose }: { artist: string; onClose: () => void }) {
  const tracks = useLibraryStore((s) => s.tracks);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const artistTracks = useMemo(() => {
    const q = artist.toLowerCase();
    return tracks.filter((t) => extractArtists(t.artists).some((a) => a.toLowerCase() === q));
  }, [tracks, artist]);

  const heroCover = artistTracks.find((t) => t.coverUrl)?.coverUrl;

  return (
    <Modal onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <button className="ly-icon-btn" onClick={onClose} aria-label="Tutup">
          <BackRegular size={18} />
        </button>
        <span style={{ fontSize: 15, fontWeight: 600 }}>Artis</span>
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: "50%",
            flexShrink: 0,
            background: "var(--bg-elevated)",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {heroCover ? (
            <img src={heroCover} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <User2Regular size={40} style={{ opacity: 0.35 }} />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {artist}
          </h2>
          <p style={{ margin: "4px 0 0", color: "var(--text-tertiary)", fontSize: 13 }}>{artistTracks.length} lagu</p>
          <button
            className="ly-btn-primary"
            style={{ marginTop: 10 }}
            disabled={artistTracks.length === 0}
            onClick={() => playTrack(artistTracks[0], artistTracks)}
          >
            <PlayRegular size={16} /> Putar semua
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {artistTracks.map((t) => (
          <div
            key={t.id}
            style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: "var(--radius-lg)", background: "var(--fill-subtle)" }}
          >
            <button className="ly-icon-btn" style={{ width: 30, height: 30 }} onClick={() => playTrack(t, artistTracks)} aria-label="Putar">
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
