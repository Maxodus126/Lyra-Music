import { useEffect, useMemo, useState } from "react";
import { PlusRegular, FolderOpenRegular, LinkRegular, Grid2Regular, ListExpansionRegular } from "@mingcute/react/core-regular";
import { ShuffleIcon } from "@solar-icons/react/linear";
import { useLibraryStore } from "../store/libraryStore";
import { TrackCard } from "../../../shared/ui/TrackCard";
import { usePlayerStore } from "../../player/store/playerStore";
import { useImportStore } from "../../import/store/importStore";
import { useImportUrlStore } from "../../import/store/importUrlStore";
import { invoke } from "@tauri-apps/api/core";
import type { Track } from "../../../shared/types/track";

const fmtDuration = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

type Tab = "all" | "liked" | "artists";
type Sort = "name" | "artist" | "duration" | "recent";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "liked", label: "Disukai" },
  { id: "artists", label: "Artis" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "name", label: "Nama" },
  { id: "artist", label: "Artis" },
  { id: "duration", label: "Durasi" },
  { id: "recent", label: "Terbaru" },
];

/** Library — tab bar + sort dropdown + grid/list toggle (ala Auralys library). */
export function LibraryPage() {
  const { tracks, loading, importing, importTracks, removeTrack, toggleLike, isLiked } = useLibraryStore();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [grid, setGrid] = useState(true);
  const [sortOpen, setSortOpen] = useState(false);

  useEffect(() => {
    useLibraryStore.getState().refresh();
  }, []);

  const filtered = useMemo(() => {
    let list = tracks;
    if (tab === "liked") list = tracks.filter((t) => isLiked(t.id));
    else if (tab === "artists") list = [...tracks].sort((a, b) => (a.artists || "").localeCompare(b.artists || ""));
    const sorted = [...list];
    if (sort === "name") sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "artist") sorted.sort((a, b) => (a.artists || "").localeCompare(b.artists || ""));
    else if (sort === "duration") sorted.sort((a, b) => a.durationMs - b.durationMs);
    return sorted;
  }, [tracks, tab, sort, isLiked]);

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      /^\.(mp3|flac|wav|ogg|opus|m4a|aac|webm)$/i.test(f.name.toLowerCase()),
    );
    if (files.length === 0) return;
    const paths = files.map((f) => (f as any).path);
    try {
      await invoke("import_local_tracks", { paths });
      await useLibraryStore.getState().refresh(true);
    } catch (err) {
      console.error(err);
    }
  };

  const renderRow = (t: Track) => (
    <div
      key={t.id}
      style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", borderRadius: "var(--radius-md)" }}
      onClick={() => playTrack(t, tracks)}
    >
      <div style={{ width: 40, height: 40, borderRadius: "var(--radius-md)", background: "var(--bg-elevated)", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {t.coverUrl ? <img src={t.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ opacity: 0.4, fontSize: 18 }}>🎵</span>}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</div>
        <div style={{ fontSize: 12.5, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.artists || "—"}</div>
      </div>
      <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{fmtDuration(t.durationMs)}</span>
      <button
        className="ly-icon-btn"
        style={{ width: 28, height: 28, color: isLiked(t.id) ? "var(--accent-primary)" : "var(--text-secondary)" }}
        onClick={(e) => { e.stopPropagation(); toggleLike(t.id); }}
        aria-label="Suka"
      >
        {isLiked(t.id) ? "♥" : "♡"}
      </button>
    </div>
  );

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 1100, display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Library</h1>
          <p style={{ margin: "2px 0 0", color: "var(--text-tertiary)", fontSize: 13 }}>{tracks.length} track lokal</p>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {tracks.length > 0 && (
            <button className="ly-btn-ghost" onClick={() => { const sh = [...tracks].sort(() => Math.random() - 0.5); playTrack(sh[0], sh); }} title="Putar semua (acak)">
              <ShuffleIcon size={14} /> Putar acak
            </button>
          )}
          <button className="ly-btn-ghost" onClick={() => useImportUrlStore.getState().openImport()}>
            <LinkRegular size={14} /> Impor dari tautan
          </button>
          <button className="ly-btn-ghost" onClick={() => useImportStore.getState().openImport([], tracks)}>
            <FolderOpenRegular size={14} /> Impor playlist
          </button>
          <button className="ly-btn-primary" onClick={() => importTracks()} disabled={importing}>
            <PlusRegular size={14} />
            {importing ? "Mengimpor…" : "Impor audio"}
          </button>
        </div>
      </div>

      {/* Tab + sort + view toggle */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 4, background: "var(--bg-toolbox)", borderRadius: "var(--radius-full)", padding: 4 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{ padding: "6px 16px", borderRadius: "var(--radius-full)", fontSize: 13, fontWeight: 600, background: tab === t.id ? "var(--fill-strong)" : "transparent", color: tab === t.id ? "var(--text-primary)" : "var(--text-secondary)" }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ position: "relative" }}>
          <button className="ly-btn-ghost" style={{ height: 32, fontSize: 12.5, padding: "0 12px" }} onClick={() => setSortOpen((o) => !o)}>
            Urutkan: {SORTS.find((s) => s.id === sort)?.label} ▾
          </button>
          {sortOpen && (
            <>
              <div style={{ position: "fixed", inset: 0, zIndex: 90 }} onClick={() => setSortOpen(false)} />
              <div style={{ position: "absolute", right: 0, top: 38, zIndex: 91, background: "var(--bg-panel)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-lg)", padding: 6, minWidth: 150, boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}>
                {SORTS.map((s) => (
                  <button key={s.id} onClick={() => { setSort(s.id); setSortOpen(false); }} style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: "var(--radius-md)", fontSize: 13, background: sort === s.id ? "var(--fill-hover)" : "transparent", fontWeight: sort === s.id ? 600 : 400 }}>
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <button className="ly-icon-btn" style={{ width: 32, height: 32, opacity: 0.7 }} onClick={() => setGrid((g) => !g)} title={grid ? "Tampilan daftar" : "Tampilan grid"}>
          {grid ? <ListExpansionRegular size={18} /> : <Grid2Regular size={18} />}
        </button>
      </div>

      <div
        style={{ flex: 1, position: "relative", minHeight: 300 }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {dragging ? (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent-primary)", fontWeight: 600, fontSize: 14 }}>
            Lepas file audio di sini untuk diimpor
          </div>
        ) : loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 80 }}><span className="ly-spinner" /></div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "80px 20px", color: "var(--text-tertiary)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.5 }}>🎵</div>
            <p style={{ fontSize: 16, fontWeight: 500, marginBottom: 4 }}>Tidak ada track</p>
            <p style={{ fontSize: 13, marginBottom: 16 }}>Impor file audio dari komputer atau tambah dari tautan playlist untuk memulai.</p>
            <button className="ly-btn-primary" onClick={() => importTracks()} disabled={importing}>
              <PlusRegular size={14} /> Impor file audio
            </button>
          </div>
        ) : grid ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(172px, 1fr))", gap: 18 }}>
            {filtered.map((t) => (
              <TrackCard key={t.id} track={t} liked={isLiked(t.id)} onLike={(tt) => toggleLike(tt.id)} onRemove={(tt) => { if (confirm(`Hapus "${tt.title}" dari library?`)) removeTrack(tt.id); }} onClick={(tt) => playTrack(tt, tracks)} />
            ))}
          </div>
        ) : (
          <div className="ly-shell-panel ly-glass" style={{ display: "flex", flexDirection: "column", padding: 6 }}>
            {filtered.map((t) => renderRow(t))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 8, paddingTop: 16, borderTop: "1px solid var(--border-primary)", display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-tertiary)" }}>
        <span>Total {fmtDuration(tracks.reduce((a, t) => a + t.durationMs, 0))}</span>
        <span>Lyra • offline-first</span>
      </div>
    </div>
  );
}
