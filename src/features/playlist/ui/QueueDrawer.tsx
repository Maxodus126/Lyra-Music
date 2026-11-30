import { useState } from "react";
import { CloseCircleRegular, PlaylistRegular, DeleteRegular, ArrowUpRegular, ArrowDownRegular } from "@mingcute/react/core-regular";
import { usePlayerStore } from "../../player/store/playerStore";
import { useNavStore } from "../../../shared/nav/store";
import { usePlaylistStore } from "../store/playlistStore";
import { useToast } from "../../../shared/ui/toast";

/** Right queue drawer — premium glass panel. */
export function QueueDrawer() {
  const { queue, currentTrack, playTrack, removeFromQueue, clearQueue, moveInQueue } = usePlayerStore();
  const setQueueOpen = useNavStore((s) => s.setQueueOpen);
  const createPlaylist = usePlaylistStore((s) => s.createPlaylist);
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");

  const saveQueueAsPlaylist = () => {
    const trimmed = name.trim();
    if (!trimmed || queue.length === 0) return;
    const id = createPlaylist(trimmed);
    const add = usePlaylistStore.getState().addToPlaylist;
    queue.forEach((t) => add(id, t.id));
    toast(`Playlist "${trimmed}" dibuat dari ${queue.length} track`);
    setName("");
    setSaving(false);
  };

  return (
    <div style={{ position: "absolute", top: "calc(var(--header-h) + var(--shell-gap))", bottom: "calc(var(--miniplayer-h) + var(--shell-gap))", right: 10, width: 360, zIndex: 80, display: "flex", flexDirection: "column", boxShadow: "-24px 0 64px rgba(0,0,0,0.55)" }}>
      <div className="ly-shell-panel ly-glass" style={{ height: "100%", borderRadius: "var(--radius-xl)", overflow: "hidden", border: "1px solid var(--border-primary)" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "14px 16px", borderBottom: "1px solid var(--border-primary)" }}>
          <strong style={{ fontSize: 14 }}>Antrean</strong>
          <div style={{ flex: 1 }} />
          {queue.length > 0 && (
            <>
              <button className="ly-btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => setSaving((o) => !o)} title="Simpan sebagai playlist">
                <PlaylistRegular size={14} /> Simpan
              </button>
              <button className="ly-icon-btn" onClick={clearQueue} aria-label="Bersihkan antrean" title="Bersihkan antrean" style={{ marginLeft: 2 }}>
                <DeleteRegular size={16} />
              </button>
            </>
          )}
          <span style={{ fontSize: 12, color: "var(--text-tertiary)", margin: "0 8px" }}>{queue.length} track</span>
          <button className="ly-icon-btn" onClick={() => setQueueOpen(false)} aria-label="Tutup"><CloseCircleRegular size={18} /></button>
        </div>

        {saving && queue.length > 0 && (
          <div style={{ display: "flex", gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--border-primary)" }}>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") saveQueueAsPlaylist(); if (e.key === "Escape") setSaving(false); }}
              placeholder="Nama playlist…"
              style={{ flex: 1, padding: "8px 10px", fontSize: 13 }}
            />
            <button className="ly-btn-primary" onClick={saveQueueAsPlaylist} disabled={!name.trim()}>Buat</button>
            <button className="ly-btn-ghost" onClick={() => setSaving(false)}>Batal</button>
          </div>
        )}

        <div style={{ flex: 1, overflowY: "auto", padding: 8 }}>
          {queue.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-tertiary)" }}>
              <span style={{ fontSize: 32, marginBottom: 8, opacity: 0.4 }}>🎵</span>
              <p style={{ fontSize: 13 }}>Antrean kosong</p>
            </div>
          ) : (
            queue.map((t, i) => {
              const active = currentTrack?.id === t.id;
              return (
                <div
                  key={t.id}
                  style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "8px 6px 8px 12px", borderRadius: "var(--radius-md)", background: active ? "var(--fill-hover)" : "transparent", cursor: "pointer" }}
                  onClick={() => playTrack(t, queue)}
                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "var(--fill-hover)"; }}
                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
                >
                  <div style={{ width: 42, height: 42, borderRadius: "var(--radius-md)", background: "var(--bg-elevated)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {t.coverUrl ? <img src={t.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} draggable={false} /> : <span style={{ opacity: 0.4 }}>🎵</span>}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: active ? 600 : 400, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</div>
                    <div style={{ fontSize: 12, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.artists || "—"}</div>
                  </div>
                  {active && (
                    <span style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 12, color: "var(--accent-primary)" }} title="Sedang diputar">
                      <span className="ly-eqbar" /><span className="ly-eqbar" /><span className="ly-eqbar" />
                    </span>
                  )}
                  <button
                    className="ly-icon-btn"
                    style={{ width: 26, height: 26, opacity: 0.6 }}
                    onClick={(e) => { e.stopPropagation(); removeFromQueue(t.id); }}
                    aria-label={`Hapus dari antrean: ${t.title}`}
                    title="Hapus dari antrean"
                  >
                    <CloseCircleRegular size={15} />
                  </button>
                  <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <button
                      className="ly-icon-btn"
                      style={{ width: 22, height: 22, opacity: 0.45 }}
                      onClick={(e) => { e.stopPropagation(); moveInQueue(i, i - 1); }}
                      disabled={i === 0}
                      aria-label="Naikkan"
                      title="Naikkan"
                    >
                      <ArrowUpRegular size={13} />
                    </button>
                    <button
                      className="ly-icon-btn"
                      style={{ width: 22, height: 22, opacity: 0.45 }}
                      onClick={(e) => { e.stopPropagation(); moveInQueue(i, i + 1); }}
                      disabled={i === queue.length - 1}
                      aria-label="Turunkan"
                      title="Turunkan"
                    >
                      <ArrowDownRegular size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
