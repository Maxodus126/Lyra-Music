import React from "react";
import { PlusRegular, PlayRegular, DeleteRegular, HeartRegular } from "@mingcute/react/core-regular";
import { usePlayerStore } from "../../features/player/store/playerStore";
import { useLibraryStore } from "../../features/library/store/libraryStore";
import { useAddToPlaylist } from "../../features/playlist/store/addToPlaylistDialog";
import { useContextMenu } from "./useContextMenu";
import type { ContextMenuAction } from "./useContextMenu";

const labelMap: { [K in ContextMenuAction]: string } = {
  play: "Putar",
  "add-to-playlist": "Tambah ke playlist",
  "toggle-like": "Suka / Batal",
  "remove-from-library": "Hapus dari library",
};

const iconMap: { [K in ContextMenuAction]: React.ReactNode } = {
  play: <PlayRegular size={14} />,
  "add-to-playlist": <PlusRegular size={14} />,
  "toggle-like": <HeartRegular size={14} />,
  "remove-from-library": <DeleteRegular size={14} />,
};

/** Right-click context menu for tracks. */
export function ContextMenu() {
  const { open, x, y, track, actions, closeMenu } = useContextMenu();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const { toggleLike, isLiked, removeTrack } = useLibraryStore();
  const tracks = useLibraryStore((s) => s.tracks);
  const { open: openAdd } = useAddToPlaylist();
  const liked = track ? isLiked(track.id) : false;

  if (!open || !track) return null;

  const run = (action: ContextMenuAction) => {
    switch (action) {
      case "play":
        playTrack(track, tracks);
        break;
      case "add-to-playlist":
        openAdd(track.id);
        break;
      case "toggle-like":
        toggleLike(track.id);
        break;
      case "remove-from-library":
        if (window.confirm(`Hapus "${track.title}" dari library?`)) removeTrack(track.id);
        break;
    }
    closeMenu();
  };

  return (
    <div
      style={{
        position: "fixed",
        left: x,
        top: y,
        zIndex: 9999,
        minWidth: 200,
        background: "var(--bg-panel)",
        border: "1px solid var(--border-secondary)",
        borderRadius: "var(--radius-lg)",
        boxShadow: "0 24px 64px rgba(0,0,0,0.6)",
        overflow: "hidden",
      }}
    >
      {actions.map((action) => (
        <button
          key={action}
          onClick={(e) => { e.stopPropagation(); run(action); }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            width: "100%",
            padding: "8px 12px",
            background: "transparent",
            border: "none",
            color: "var(--text-primary)",
            fontSize: 13,
            cursor: "pointer",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          <span style={{ width: 20, display: "inline-flex", justifyContent: "center" }}>{iconMap[action]}</span>
          {action === "toggle-like" ? (
            <span>{liked ? "Batal sukai" : labelMap[action]}</span>
          ) : (
            <span>{labelMap[action]}</span>
          )}
        </button>
      ))}
    </div>
  );
}
