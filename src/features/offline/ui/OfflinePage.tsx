import { useEffect } from "react";
import { DownloadRegular } from "@mingcute/react/core-regular";
import { useOfflineStore } from "../store/offlineStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { useLibraryStore } from "../../library/store/libraryStore";
import { useToast } from "../../../shared/ui/toast";

const fmtDur = (ms?: number) => {
  if (!ms) return "—";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Offline mode + download queue page. Downloads tracks to local cache so they play without internet. */
export function OfflinePage() {
  const { offline, queue, setOffline, downloadTrack, isCached } = useOfflineStore();
  const tracks = useLibraryStore((s) => s.tracks);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toast = useToast();

  useEffect(() => {
    // Mark queued tracks as done if cached (persistence safety).
    (async () => {
      for (const q of queue) {
        if (q.status === "downloading" || q.status === "queued") {
          const cached = await isCached(q.id);
          if (cached) {
            useOfflineStore.setState({
              queue: queue.map((x) => (x.id === q.id ? { ...x, status: "done", progress: 100 } : x)),
            });
          }
        }
      }
    })();
  }, []);

  const addToOffline = async (id: string, title: string, artists: string, url: string) => {
    const cached = await isCached(id);
    if (cached) {
      toast("Sudah tersedia offline.", "success");
      return;
    }
    await downloadTrack(id, title, artists, url);
  };

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 960, display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <div style={{ width: 34, height: 34, borderRadius: 8, background: "var(--brand-gradient)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(139, 92, 246, 0.35)" }}>
          <DownloadRegular size={16} style={{ color: "#000" }} />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Offline</h1>
          <p style={{ margin: "2px 0 0", color: "var(--text-tertiary)", fontSize: 13 }}>
            Unduh track untuk diputar tanpa internet
          </p>
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button className={`ly-btn-ghost ${offline ? "ly-icon-btn--active" : ""}`} onClick={() => setOffline(!offline)} aria-label="Mode offline">
          {offline ? "✓ " : ""}Mode offline
        </button>
      </div>

      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 10 }}>Unduhan</div>
        {queue.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 220, color: "var(--text-tertiary)" }}>
            <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.4 }}>📥</div>
            <p>Belum ada track di antrean unduhan.</p>
            <p style={{ fontSize: 12, marginTop: 4 }}>Tambahkan track dari Library atau hasil impor playlist.</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {queue.map((q) => (
              <div key={q.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: "var(--radius-md)", background: "var(--fill-subtle)" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{q.artists || "—"}</div>
                </div>
                <div style={{ width: 110 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: "var(--text-tertiary)" }}>{Math.round(q.progress)}%</span>
                    <span style={{ color: q.status === "done" ? "var(--accent-success)" : q.status === "error" ? "var(--accent-warning)" : "var(--text-secondary)", fontWeight: 600 }}>
                      {q.status === "done" ? "Selesai" : q.status === "error" ? "Gagal" : "Mengunduh…"}
                    </span>
                  </div>
                  <div style={{ height: 4, background: "var(--fill-strong)", borderRadius: 2, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${q.progress}%`, background: q.status === "done" ? "var(--accent-success)" : q.status === "error" ? "var(--accent-warning)" : "var(--accent-primary)" }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ paddingTop: 12, borderTop: "1px solid var(--border-primary)" }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 10 }}>Library lokal</div>
        {tracks.length === 0 ? (
          <p style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Belum ada track.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(172px, 1fr))", gap: 14 }}>
            {tracks.map((t) => {
              const cached = queue.some((q) => q.id === t.id && q.status === "done");
              return (
                <div key={t.id} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-primary)", borderRadius: "var(--radius-md)", padding: 10, cursor: "pointer" }}
                  onClick={() => playTrack(t, tracks)}>
                  <div style={{ width: "100%", height: 100, borderRadius: 8, background: "var(--bg-elevated)", overflow: "hidden", marginBottom: 8, position: "relative" }}>
                    {t.coverUrl ? <img src={t.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} draggable={false} /> : <span style={{ fontSize: 24, opacity: 0.3 }}>🎵</span>}
                    {cached && <div style={{ position: "absolute", top: 4, right: 4, background: "var(--accent-success)", color: "#000", borderRadius: 4, padding: "2px 5px", fontSize: 9, fontWeight: 700 }}>OFFLINE</div>}
                    {!cached && (
                      <button style={{ position: "absolute", bottom: 4, right: 4, background: "var(--accent-primary)", color: "#fff", borderRadius: 4, padding: "3px 7px", fontSize: 10, fontWeight: 600 }} onClick={(e) => { e.stopPropagation(); addToOffline(t.id, t.title, t.artists, t.url); }}>Unduh</button>
                    )}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 2 }}>{t.title}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-tertiary)" }}>{t.artists || "—"} · {fmtDur(t.durationMs)}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
