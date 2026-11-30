import { useState } from "react";
import { PlusRegular } from "@mingcute/react/core-regular";
import { Modal } from "../../../shared/ui/Modal";
import { useAddToPlaylist } from "../store/addToPlaylistDialog";
import { usePlaylistStore } from "../store/playlistStore";
import { useLibraryStore } from "../../library/store/libraryStore";
import { useToast } from "../../../shared/ui/toast";

/** Global dialog to add one track to a playlist (create if none exists). */
export function AddToPlaylistDialog() {
  const { trackId, close } = useAddToPlaylist();
  const playlists = usePlaylistStore((s) => s.playlists);
  const { createPlaylist, addToPlaylist } = usePlaylistStore();
  const tracks = useLibraryStore((s) => s.tracks);
  const toast = useToast();
  const [newName, setNewName] = useState("");

  if (!trackId) return null;
  const track = tracks.find((t) => t.id === trackId);

  const handleAdd = (pid: string) => {
    addToPlaylist(pid, trackId);
    const name = playlists.find((p) => p.id === pid)?.name ?? "playlist";
    toast(`Ditambahkan ke ${name}.`, "success");
    close();
  };

  const handleCreate = () => {
    const name = newName.trim() || "Playlist baru";
    const pid = createPlaylist(name);
    addToPlaylist(pid, trackId);
    toast(`Dibuat & ditambahkan ke ${name}.`, "success");
    setNewName("");
    close();
  };

  return (
    <Modal onClose={close} title={`Tambah ${track ? `"${track.title}"` : "track"} ke playlist`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflow: "auto" }}>
          {playlists.length === 0 ? (
            <p style={{ margin: 0, color: "var(--text-tertiary)", fontSize: 13 }}>
              Belum ada playlist. Buat satu di bawah untuk menambahkan track ini.
            </p>
          ) : (
            playlists.map((p) => (
              <button
                key={p.id}
                onClick={() => handleAdd(p.id)}
                style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: "var(--radius-md)", background: "var(--fill-subtle)", border: "1px solid var(--border-primary)", color: "var(--text-primary)", textAlign: "left", cursor: "pointer" }}
              >
                <div style={{ width: 36, height: 36, borderRadius: 8, background: "var(--brand-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: 14 }}>🎵</span>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{p.trackIds.length} track</div>
                </div>
              </button>
            ))
          )}
        </div>

        <div style={{ borderTop: "1px solid var(--border-primary)", paddingTop: 14, display: "flex", gap: 8 }}>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama playlist baru…"
            style={{ flex: 1, padding: "9px 12px", fontSize: 13 }}
            onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
          />
          <button className="ly-btn-primary" onClick={handleCreate}>
            <PlusRegular size={14} /> Buat
          </button>
        </div>
      </div>
    </Modal>
  );
}
