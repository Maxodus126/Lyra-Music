import { useState } from "react";
import { createPortal } from "react-dom";
import { PlayRegular, DeleteRegular, PlusRegular } from "@mingcute/react/core-regular";
import { HeartFilled } from "@mingcute/react/core-filled";
import { HeartRegular } from "@mingcute/react/core-regular";
import type { Track } from "../types/track";
import { usePlayerStore } from "../../features/player/store/playerStore";
import { useLibraryStore } from "../../features/library/store/libraryStore";
import { extractArtists } from "../../features/artist/lib/artists";
import { ArtistPage } from "../../features/artist/ui/ArtistPage";
import { useAddToPlaylist } from "../../features/playlist/store/addToPlaylistDialog";
import { useContextMenu } from "./useContextMenu";

function coverUrl(t: Track): string | undefined {
  return t.coverUrl;
}

/** Premium glass track card — hover reveals play, favorite, remove actions.
    Artist names are clickable and open ArtistPage via portal. */
export function TrackCard({
  track,
  onClick,
  onLike,
  liked,
  onRemove,
  queue,
}: {
  track: Track;
  onClick?: (t: Track) => void;
  onLike?: (t: Track) => void;
  liked?: boolean;
  onRemove?: (t: Track) => void;
  /** Playback context so next/prev continue through it. Defaults to whole library. */
  queue?: Track[];
}) {
  const [hover, setHover] = useState(false);
  const [openArtist, setOpenArtist] = useState<string | null>(null);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const libraryTracks = useLibraryStore((s) => s.tracks);
  const openAddDialog = useAddToPlaylist((s) => s.open);
  const playQueue = queue ?? libraryTracks;

  const artists = extractArtists(track.artists);

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="ly-card"
      style={{ cursor: "pointer", position: "relative", transition: "all 200ms ease", boxShadow: hover ? "0 28px 70px rgba(0,0,0,0.6)" : undefined }}
      onClick={() => (onClick ? onClick(track) : playTrack(track, playQueue))}
      onContextMenu={(e) => {
        e.preventDefault();
        useContextMenu.getState().openMenu(e.clientX, e.clientY, track);
      }}
    >
      <div className="ly-card-image-wrap">
        {coverUrl(track) ? (
          <img src={coverUrl(track)} alt="" draggable={false} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, opacity: 0.25 }}>🎵</div>
        )}
        <div className="ly-card-actions">
          <button
            className="ly-icon-btn"
            style={{ background: "rgba(139, 92, 246, 0.9)", color: "#fff", boxShadow: "0 8px 16px rgba(139, 92, 246, 0.4)" }}
            onClick={(e) => { e.stopPropagation(); playTrack(track, playQueue); }}
            aria-label="Putar"
          >
            <PlayRegular size={16} />
          </button>
          {onLike && (
            <button className="ly-icon-btn" style={{ color: liked ? "var(--accent-primary)" : undefined }} onClick={(e) => { e.stopPropagation(); onLike(track); }} aria-label="Suka">
              {liked ? <HeartFilled size={16} /> : <HeartRegular size={16} />}
            </button>
          )}
          <button
            className="ly-icon-btn"
            style={{ color: "var(--text-secondary)" }}
            onClick={(e) => { e.stopPropagation(); openAddDialog(track.id); }}
            aria-label="Tambah ke playlist"
          >
            <PlusRegular size={16} />
          </button>
          {hover && onRemove && (
            <button className="ly-icon-btn" onClick={(e) => { e.stopPropagation(); onRemove(track); }} aria-label="Hapus">
              <DeleteRegular size={16} />
            </button>
          )}
        </div>
        <div style={{ position: "absolute", bottom: 8, right: 8, display: "flex", alignItems: "center", gap: 4, padding: "4px 7px", borderRadius: 999, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <span style={{ fontSize: 10.5, color: "#fff", fontWeight: 600, whiteSpace: "nowrap" }}>{Math.floor(track.durationMs / 60000)}:{((track.durationMs % 60000) / 1000).toString().padStart(2, "0")}</span>
        </div>
      </div>
      <div style={{ padding: "12px 12px 14px", display: "flex", flexDirection: "column", gap: 3 }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={track.title}>
          {track.title}
        </span>
        <span style={{ display: "flex", flexWrap: "wrap", gap: 2, fontSize: 12, color: "var(--text-tertiary)" }}>
          {artists.length === 0 ? (
            "—"
          ) : (
            artists.map((a, i) => (
              <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                {i > 0 && <span style={{ color: "var(--text-tertiary)" }}>·</span>}
                <button
                  title={`Buka artis ${a}`}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    margin: 0,
                    cursor: "pointer",
                    color: "inherit",
                    fontSize: "inherit",
                    textAlign: "left",
                    textDecoration: "underline",
                    textDecorationColor: "rgba(255,255,255,0.25)",
                    textUnderlineOffset: 2,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: 150,
                    transition: "color 120ms",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-tertiary)")}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenArtist(a);
                  }}
                >
                  {a}
                </button>
              </span>
            ))
          )}
        </span>
      </div>
      {openArtist && createPortal(<ArtistPage artist={openArtist} onClose={() => setOpenArtist(null)} />, document.body)}
    </div>
  );
}
