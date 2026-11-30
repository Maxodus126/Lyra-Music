import { useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { PlayRegular, CloseCircleRegular, CheckCircleRegular } from "@mingcute/react/core-regular";
import { Modal } from "../../../shared/ui/Modal";
import { useImportStore } from "../store/importStore";
import { parsePlaylist } from "../lib/parsers";
import { useLibraryStore } from "../../library/store/libraryStore";
import { usePlaylistStore } from "../../playlist/store/playlistStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { useToast } from "../../../shared/ui/toast";

const fmtDur = (ms?: number) => {
  if (!ms) return "—";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

export function ImportPlaylistModal() {
  const { open: isOpen, items, summary, closeImport, setDecision, setAll } = useImportStore();
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = usePlaylistStore((s) => s.playlists);
  const { createPlaylist, addToPlaylist } = usePlaylistStore();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toast = useToast();
  const [targetPlaylist, setTargetPlaylist] = useState<string>("__new__");
  const [playlistName, setPlaylistName] = useState("");
  const [imported, setImported] = useState(false);
  const [reading, setReading] = useState(false);

  if (!isOpen) return null;

  const handlePickFile = async () => {
    const selected = await openDialog({
      multiple: false,
      filters: [
        { name: "Playlist", extensions: ["csv", "m3u", "m3u8", "json"] },
      ],
    });
    if (!selected) return;
    const file = Array.isArray(selected) ? selected[0] : selected;
    const name = file.split(/[\\/]/).pop() ?? "playlist";
    setReading(true);
    try {
      const text = await invoke<string>("read_playlist_file", { path: file });
      const parsed = parsePlaylist(text, name);
      useImportStore.getState().openImport(parsed.tracks, tracks);
      if (parsed.tracks.length === 0) toast("Tidak ada track terbaca dari file.", "error");
    } catch (e) {
      toast(`Gagal membaca file: ${String(e)}`, "error");
    } finally {
      setReading(false);
    }
  };

  const handleConfirm = () => {
    const approved = items.filter((i) => i.decision === "approve" && i.proposed);
    if (approved.length === 0) return;
    let pid = targetPlaylist;
    if (targetPlaylist === "__new__") {
      pid = createPlaylist(playlistName.trim() || "Impor playlist");
    }
    for (const it of approved) {
      if (it.proposed) addToPlaylist(pid, it.proposed.id);
    }
    setImported(true);
    setTimeout(() => closeImport(), 1600);
  };

  return (
    <Modal onClose={closeImport} title="Impor playlist">
      {summary && (
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--text-tertiary)" }}>
          {summary.matched} cocok · {summary.unmatched} tidak ditemukan di library
        </p>
      )}

      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <button className="ly-btn-ghost" onClick={handlePickFile} disabled={reading}>{reading ? "Membaca…" : "Pilih file (CSV/M3U/JSON)"}</button>
        <button className="ly-btn-ghost" onClick={() => setAll("approve")}>Setujui semua</button>
        <button className="ly-btn-ghost" onClick={() => setAll("deny")}>Tolak semua</button>
      </div>

      {items.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflow: "auto" }}>
          {items.map((it) => (
            <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: "var(--radius-lg)", background: "var(--fill-subtle)" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {it.source.title}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {it.source.artists || "—"} · {fmtDur(it.source.durationMs)}
                </div>
              </div>
              {it.proposed ? (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>→</span>
                  <div style={{ fontSize: 12, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                    {it.proposed.title}
                  </div>
                  <button className="ly-icon-btn" style={{ width: 26, height: 26 }} onClick={() => playTrack(it.proposed!, [it.proposed!])} aria-label="Putar"><PlayRegular size={14} /></button>
                </div>
              ) : (
                <span style={{ fontSize: 11, color: "var(--accent-warning)" }}>tidak cocok</span>
              )}
              <button
                className="ly-icon-btn"
                style={{ width: 26, height: 26, color: it.decision === "approve" ? "var(--accent-primary)" : undefined }}
                onClick={() => setDecision(it.id, it.decision === "approve" ? "deny" : "approve")}
                aria-label={it.decision === "approve" ? "Tolak" : "Setujui"}
              >
                {it.decision === "approve" ? <CheckCircleRegular size={16} /> : <CloseCircleRegular size={16} />}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Belum ada file dipilih.</p>
      )}

      <div style={{ borderTop: "1px solid var(--border-primary)", marginTop: 14, paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select value={targetPlaylist} onChange={(e) => setTargetPlaylist(e.target.value)} style={{ flex: 1, background: "var(--bg-surface)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-control)", padding: "8px 10px", color: "var(--text-primary)", outline: "none" }}>
            <option value="__new__">Playlist baru…</option>
            {playlists.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {targetPlaylist === "__new__" && (
            <input value={playlistName} onChange={(e) => setPlaylistName(e.target.value)} placeholder="Nama playlist…" style={{ flex: 1, background: "var(--bg-surface)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-control)", padding: "8px 10px", color: "var(--text-primary)", outline: "none" }} />
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button className="ly-btn-ghost" onClick={closeImport}>Batal</button>
          <button className="ly-btn-primary" onClick={handleConfirm} disabled={!items.some((i) => i.decision === "approve" && i.proposed)}>
            {imported ? "✓ Ditambahkan" : "Tambahkan ke playlist"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

