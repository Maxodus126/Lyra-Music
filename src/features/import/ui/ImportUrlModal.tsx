import { useState } from "react";
import { PlayRegular, CloseCircleRegular, CheckCircleRegular } from "@mingcute/react/core-regular";
import { Modal } from "../../../shared/ui/Modal";
import { useImportUrlStore } from "../store/importUrlStore";
import { usePlaylistStore } from "../../playlist/store/playlistStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { useToast } from "../../../shared/ui/toast";

const fmtDur = (ms?: number) => {
  if (!ms) return "—";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Import playlist dari URL Spotify / YouTube Music (Share-link, ala Auralys).
 *  Streaming-first: setap track di-resolve ke YouTube, langsung playable,
 *  tanpa perlu pustaka / file lokal. */
export function ImportUrlModal() {
  const { open: isOpen, items, loading, error, summary, closeImport, resolveUrl, setDecision, setAll } =
    useImportUrlStore();
  const playlists = usePlaylistStore((s) => s.playlists);
  const { createPlaylist, appendTracks } = usePlaylistStore();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toast = useToast();

  const [url, setUrl] = useState("");
  const [target, setTarget] = useState("__new__");
  const [name, setName] = useState("");

  if (!isOpen) return null;

  const handleResolve = async () => {
    if (!url.trim()) return;
    await resolveUrl(url.trim());
  };

  const handleConfirm = () => {
    const approved = items.filter((i) => i.decision === "approve" && i.stream);
    if (approved.length === 0) {
      toast("Tidak ada track yang disetujui.", "error");
      return;
    }
    const pid = target === "__new__" ? createPlaylist(name.trim() || "Impor playlist") : target;
    appendTracks(pid, approved.map((i) => i.stream!));
    toast(`${approved.length} track streaming ditambahkan ke playlist.`, "success");
    closeImport();
  };

  return (
    <Modal onClose={closeImport} title="Impor dari tautan playlist">
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--text-tertiary)" }}>
        Tempel tautan playlist Spotify atau YouTube Music. Setiap track akan dicari di YouTube dan langsung bisa diputar — tanpa perlu impor file lokal.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <input
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://open.spotify.com/playlist/… atau https://music.youtube.com/playlist?list=…"
          style={{ flex: 1, padding: "9px 12px", background: "var(--bg-surface)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-control)", color: "var(--text-primary)", fontSize: 13, outline: "none" }}
          onKeyDown={(e) => { if (e.key === "Enter") handleResolve(); }}
        />
        <button className="ly-btn-primary" onClick={handleResolve} disabled={loading || !url.trim()}>
          {loading ? <span className="ly-spinner" /> : "Ambil"}
        </button>
      </div>

      {error && (
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--accent-primary)" }}>{error}</p>
      )}

      {summary && (
        <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-tertiary)" }}>
            {summary.matched} stream siap · {summary.failed} gagal dicari
          </p>
          <div style={{ flex: 1 }} />
          <button className="ly-btn-ghost" style={{ height: 28 }} onClick={() => setAll("approve")}>Setujui semua</button>
          <button className="ly-btn-ghost" style={{ height: 28, marginLeft: 6 }} onClick={() => setAll("deny")}>Tolak semua</button>
        </div>
      )}

      {items.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 300, overflow: "auto", marginBottom: 14 }}>
          {items.map((it) => (
            <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: "var(--radius-lg)", background: "var(--fill-subtle)" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.source.title}</div>
                <div style={{ fontSize: 12, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {it.source.artists || "—"} · {fmtDur(it.source.duration_ms)}
                </div>
              </div>
              {it.stream ? (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>→</span>
                  <div style={{ fontSize: 12, maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                    {it.stream.title}
                  </div>
                  <button className="ly-icon-btn" style={{ width: 26, height: 26 }} onClick={() => playTrack(it.stream!, [it.stream!])} aria-label="Putar"><PlayRegular size={14} /></button>
                </div>
              ) : (
                <span style={{ fontSize: 11, color: "var(--accent-warning)" }}>gagal dicari</span>
              )}
              {it.stream && (
                <button
                  className="ly-icon-btn"
                  style={{ width: 26, height: 26, color: it.decision === "approve" ? "var(--accent-primary)" : undefined }}
                  onClick={() => setDecision(it.id, it.decision === "approve" ? "deny" : "approve")}
                  aria-label={it.decision === "approve" ? "Tolak" : "Setujui"}
                >
                  {it.decision === "approve" ? <CheckCircleRegular size={16} /> : <CloseCircleRegular size={16} />}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div style={{ borderTop: "1px solid var(--border-primary)", paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <select value={target} onChange={(e) => setTarget(e.target.value)} style={{ flex: 1, background: "var(--bg-surface)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-control)", padding: "8px 10px", color: "var(--text-primary)", outline: "none" }}>
            <option value="__new__">Playlist baru…</option>
            {playlists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {target === "__new__" && (
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama playlist…" style={{ flex: 1, background: "var(--bg-surface)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-control)", padding: "8px 10px", color: "var(--text-primary)", outline: "none" }} />
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button className="ly-btn-ghost" onClick={closeImport}>Batal</button>
          <button className="ly-btn-primary" onClick={handleConfirm} disabled={!items.some((i) => i.decision === "approve" && i.stream)}>
            Tambahkan ke playlist
          </button>
        </div>
      </div>
    </Modal>
  );
}
