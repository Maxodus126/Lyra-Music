import { useState } from "react";
import { PlusRegular, DeleteRegular, PlayRegular, Music2Regular, HeartRegular } from "@mingcute/react/core-regular";
import { usePlaylistStore } from "../store/playlistStore";
import { useLibraryStore } from "../../library/store/libraryStore";
import { useStatsStore, topSongs } from "../../library/store/statsStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { Modal } from "../../../shared/ui/Modal";
import type { Track } from "../../../shared/types/track";

/** Local playlists — persisted, glass UI. */
export function PlaylistsPage() {
  const { playlists, createPlaylist, deletePlaylist, removeFromPlaylist, renamePlaylist } = usePlaylistStore();
  const tracks = useLibraryStore((s) => s.tracks);
  const liked = useLibraryStore((s) => s.liked);
  const events = useStatsStore((s) => s.events);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");

  // Auto-playlists (ala Auralys): derived from stats + liked.
  const topIds = topSongs(events, 20).map((s) => tracks.find((t) => t.title === s.title)?.id).filter((x): x is string => Boolean(x));
  const likedIds = liked.filter((id) => tracks.some((t) => t.id === id));
  const autoPlaylists = [
    topIds.length > 0 ? { id: "top", name: "Top diputar", trackIds: topIds, Icon: Music2Regular, grad: true } : null,
    likedIds.length > 0 ? { id: "liked", name: "Disukai", trackIds: likedIds, Icon: HeartRegular, grad: false } : null,
  ].filter(Boolean) as { id: string; name: string; trackIds: string[]; Icon: any; grad: boolean }[];

  const findAuto = (id: string) => autoPlaylists.find((a) => a.id === id);
  const open = playlists.find((p) => p.id === openId) ?? findAuto(openId ?? "");
  const isAutoOpen = open ? autoPlaylists.some((a) => a.id === open.id) : false;
  const openTracks: Track[] = open
    ? (open as { tracks?: Track[] }).tracks
      ?? open.trackIds.map((id) => tracks.find((t) => t.id === id)).filter((t): t is Track => Boolean(t))
    : [];

  const submitCreate = () => {
    if (!name.trim()) return;
    createPlaylist(name.trim());
    setName("");
    setCreating(false);
  };

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 1000, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 34, height: 34, borderRadius: 8, background: "var(--brand-gradient)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(139,92,246,0.35)" }}>
          <Music2Regular size={16} style={{ color: "#000" }} />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Playlist</h1>
          <p style={{ margin: "2px 0 0", color: "var(--text-tertiary)", fontSize: 13 }}>{playlists.length} playlist lokal</p>
        </div>
        <div style={{ flex: 1 }} />
        <button className="ly-btn-primary" onClick={() => setCreating(true)}>
          <PlusRegular size={14} /> Playlist baru
        </button>
      </div>

      {creating && (
        <Modal onClose={() => setCreating(false)} title="Playlist baru">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama playlist…"
            style={{ width: "100%", marginBottom: 16, padding: "11px 14px", fontSize: 14 }}
            onKeyDown={(e) => { if (e.key === "Enter") submitCreate(); }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button className="ly-btn-ghost" onClick={() => setCreating(false)}>Batal</button>
            <button className="ly-btn-primary" disabled={!name.trim()} onClick={submitCreate}>Buat</button>
          </div>
        </Modal>
      )}

      {playlists.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 20px", color: "var(--text-tertiary)" }}>
          <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.4 }}>🎧</div>
          <p style={{ fontSize: 15 }}>Belum ada playlist.</p>
          <p style={{ fontSize: 13 }}>Buat playlist untuk mengelompokkan track favoritmu.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
          {autoPlaylists.map((p) => (
            <div key={p.id} className="ly-card" style={{ padding: 16, cursor: "pointer", border: p.grad ? "1px solid var(--border-accent)" : undefined }} onClick={() => setOpenId(p.id)}>
              <div style={{ width: "100%", aspectRatio: "1/1", borderRadius: "var(--radius-md)", background: p.grad ? "var(--brand-gradient)" : "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12, fontSize: 34, opacity: 0.9 }}>
                <p.Icon size={34} style={{ color: p.grad ? "#000" : "var(--accent-primary)" }} />
              </div>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 4 }}>
                <strong style={{ flex: 1, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</strong>
                <span style={{ fontSize: 11, color: "var(--text-tertiary)", background: "var(--bg-toolbox)", padding: "2px 8px", borderRadius: "var(--radius-full)" }}>otomatis</span>
              </div>
              <p style={{ margin: 0, color: "var(--text-tertiary)", fontSize: 13 }}>{p.trackIds.length} track</p>
            </div>
          ))}
          {playlists.map((p) => (
            <div key={p.id} className="ly-card" style={{ padding: 16, cursor: "pointer" }} onClick={() => setOpenId(p.id)}>
              <div style={{ width: "100%", aspectRatio: "1/1", borderRadius: "var(--radius-md)", background: "var(--brand-gradient)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12, fontSize: 34, opacity: 0.9 }}>
                🎵
              </div>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 4 }}>
                <strong style={{ flex: 1, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</strong>
                <button className="ly-icon-btn" style={{ width: 28, height: 28 }} onClick={(e) => { e.stopPropagation(); if (confirm(`Hapus playlist "${p.name}"?`)) deletePlaylist(p.id); }} aria-label="Hapus">
                  <DeleteRegular size={16} />
                </button>
              </div>
              <p style={{ margin: 0, color: "var(--text-tertiary)", fontSize: 13 }}>{p.trackIds.length} track</p>
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal onClose={() => setOpenId(null)} title={open.name}>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <button className="ly-btn-primary" disabled={openTracks.length === 0} onClick={() => playTrack(openTracks[0], openTracks)}>
              <PlayRegular size={14} /> Putar semua
            </button>
            {!isAutoOpen && (
              <button className="ly-btn-ghost" onClick={() => { setRenaming(open.id); setRenameVal(open.name); }}>Ubah nama</button>
            )}
          </div>

          {renaming === open.id && (
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input value={renameVal} onChange={(e) => setRenameVal(e.target.value)} style={{ flex: 1, padding: "8px 10px", fontSize: 13 }} />
              <button className="ly-btn-primary" onClick={() => { if (renameVal.trim()) renamePlaylist(open.id, renameVal.trim()); setRenaming(null); }}>Simpan</button>
            </div>
          )}

          {openTracks.length === 0 ? (
            <p style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Playlist kosong. Tambah track via ikon + pada kartu di Library.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {openTracks.map((t, index) => {
                const handleDragStart = (e: React.DragEvent) => {
                  e.dataTransfer.setData("text/plain", t.id);
                  e.dataTransfer.effectAllowed = "move";
                };
                const handleDragOver = (e: React.DragEvent) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                };
                const handleDrop = async (e: React.DragEvent) => {
                  e.preventDefault();
                  const draggedId = e.dataTransfer.getData("text/plain");
                  if (!draggedId || draggedId === t.id) return;
                  const draggedIdx = openTracks.findIndex((x) => x.id === draggedId);
                  const newTrackIds = [...open.trackIds];
                  newTrackIds.splice(draggedIdx, 1);
                  newTrackIds.splice(index, 0, draggedId);
                  usePlaylistStore.getState().reorderTrackIds(open.id, newTrackIds);
                };
                return (
                  <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: "var(--radius-md)", background: "var(--fill-subtle)" }} draggable onDragStart={handleDragStart} onDragOver={handleDragOver} onDrop={handleDrop}>
                    <button className="ly-icon-btn" style={{ width: 28, height: 28 }} onClick={(e) => { e.stopPropagation(); playTrack(t, openTracks); }} aria-label="Putar"><PlayRegular size={16} /></button>
                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13.5 }}>{t.title}</span>
                    {!isAutoOpen && (
                      <button className="ly-icon-btn" style={{ width: 28, height: 28 }} onClick={() => removeFromPlaylist(open.id, t.id)} aria-label="Hapus"><DeleteRegular size={16} /></button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
