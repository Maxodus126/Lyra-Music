import { useEffect, useState } from "react";
import { Search3Regular, HeartRegular } from "@mingcute/react/core-regular";
import { useLibraryStore } from "../store/libraryStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { TrackCard } from "../../../shared/ui/TrackCard";

/** Saved / liked tracks — filtered grid, remove via heart. */
export function SavedPage() {
  const { tracks, liked, toggleLike } = useLibraryStore();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [query, setQuery] = useState("");

  useEffect(() => {
    useLibraryStore.getState().refresh();
  }, []);

  const saved = tracks.filter((t) => liked.includes(t.id));
  const q = query.trim().toLowerCase();
  const visible = q ? saved.filter((t) => t.title.toLowerCase().includes(q) || t.artists.toLowerCase().includes(q)) : saved;

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 1100, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 34, height: 34, borderRadius: 8, background: "linear-gradient(135deg,#f43f5e,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(244,63,94,0.3)" }}>
          <HeartRegular size={16} />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Disimpan</h1>
          <p style={{ margin: "2px 0 0", color: "var(--text-tertiary)", fontSize: 13 }}>{visible.length} track disukai</p>
        </div>
        <div style={{ flex: 1 }} />
        {saved.length > 0 && (
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search3Regular size={15} style={{ position: "absolute", left: 12, color: "var(--text-tertiary)" }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari track tersimpan"
              style={{ height: 38, padding: "0 14px 0 36px", borderRadius: 999, fontSize: 13, width: 220 }}
            />
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 20px", color: "var(--text-tertiary)" }}>
          <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.4 }}>💜</div>
          <p style={{ fontSize: 15 }}>{saved.length === 0 ? "Belum ada track disimpan." : "Tidak ada hasil."}</p>
          <p style={{ fontSize: 13 }}>Tekan ikon hati pada track untuk menyimpannya.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(172px, 1fr))", gap: 18 }}>
          {visible.map((t) => (
            <TrackCard
              key={t.id}
              track={t}
              liked
              onLike={(tt) => toggleLike(tt.id)}
              onRemove={(tt) => toggleLike(tt.id)}
              onClick={(tt) => playTrack(tt, saved)}
              queue={saved}
            />
          ))}
        </div>
      )}
    </div>
  );
}
