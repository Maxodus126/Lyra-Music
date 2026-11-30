import { useMemo } from "react";
import { useStatsStore, topSongs, topArtists, streak } from "../store/statsStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { useLibraryStore } from "../store/libraryStore";

/** Buat poster 9:16 (canvas) dari top songs → unduh PNG. Murni lokal. */
function downloadPoster(songs: { title: string; artists: string; count: number }[]) {
  const W = 1080, H = 1920;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1e2128");
  g.addColorStop(0.5, "#15171c");
  g.addColorStop(1, "#0b0c0f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#f2f4f7";
  ctx.font = "700 96px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("Lyra Recap", W / 2, 240);

  ctx.fillStyle = "#8b92a0";
  ctx.font = "500 40px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("Top 10 • 2026", W / 2, 320);

  // garis aksen
  ctx.fillStyle = "#8b5cf6";
  ctx.fillRect(W / 2 - 90, 380, 180, 8);

  const rows = songs.slice(0, 10);
  const y0 = 480, rh = 128;
  rows.forEach((s, i) => {
    const y = y0 + i * rh;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "700 44px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(i + 1).padStart(2, "0"), 120, y + 40);

    ctx.fillStyle = "#f2f4f7";
    ctx.font = "600 46px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(s.title.slice(0, 30), 220, y + 30);

    ctx.fillStyle = "#b4bac6";
    ctx.font = "400 34px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(s.artists.slice(0, 40), 220, y + 78);

    ctx.fillStyle = "#8b92a0";
    ctx.font = "400 30px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`${s.count}×`, W - 120, y + 40);

    if (i < rows.length - 1) {
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(120, y0 + (i + 1) * rh - 40);
      ctx.lineTo(W - 120, y0 + (i + 1) * rh - 40);
      ctx.stroke();
    }
  });

  ctx.fillStyle = "#8b92a0";
  ctx.font = "400 32px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Lyra — offline-first music player", W / 2, H - 120);

  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = "lyra-recap.png";
  a.click();
}

/** Statistik — top songs/artis + listening streak (ala Auralys recap). */
export function StatsPage() {
  const events = useStatsStore((s) => s.events);
  const clear = useStatsStore((s) => s.clear);
  const tracks = useLibraryStore((s) => s.tracks);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const songs = useMemo(() => topSongs(events, 10), [events]);
  const artists = useMemo(() => topArtists(events, 8), [events]);
  const st = useMemo(() => streak(events), [events]);

  const playSong = (title: string) => {
    const t = tracks.find((x) => x.title === title);
    if (t) playTrack(t, tracks);
  };

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 1000, display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Statistik</h1>
        <div style={{ flex: 1 }} />
        {events.length > 0 && (
          <>
            <button className="ly-btn-primary" style={{ fontSize: 12.5 }} onClick={() => downloadPoster(songs)}>
              Buat poster
            </button>
            <button className="ly-btn-ghost" style={{ fontSize: 12.5 }} onClick={() => { if (confirm("Bersihkan semua statistik?")) clear(); }}>
              Hapus riwayat
            </button>
          </>
        )}
      </div>

      {/* Streak cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14 }}>
        {[
          { label: "Streak hari ini", value: st.current },
          { label: "Terpanjang", value: st.longest },
          { label: "Hari aktif", value: st.totalDays },
        ].map((c) => (
          <div key={c.label} className="ly-shell-panel ly-glass" style={{ padding: "18px 20px" }}>
            <div style={{ fontSize: 30, fontWeight: 800, color: "var(--text-primary)" }}>{c.value}</div>
            <div style={{ fontSize: 12.5, color: "var(--text-tertiary)", marginTop: 2 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {events.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 20px", color: "var(--text-tertiary)" }}>
          <div style={{ fontSize: 46, marginBottom: 12, opacity: 0.5 }}>📊</div>
          <p style={{ fontSize: 16, fontWeight: 500, marginBottom: 4 }}>Belum ada data</p>
          <p style={{ fontSize: 13 }}>Putar beberapa lagu dulu — statistik muncul otomatis.</p>
        </div>
      ) : (
        <>
          {/* Top songs */}
          <section>
            <h2 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 700 }}>Paling sering diputar</h2>
            <div className="ly-shell-panel ly-glass" style={{ overflow: "hidden" }}>
              {songs.map((s, i) => (
                <button
                  key={s.title + i}
                  onClick={() => playSong(s.title)}
                  style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", padding: "12px 18px", borderBottom: i < songs.length - 1 ? "1px solid var(--border-primary)" : "none", textAlign: "left" }}
                >
                  <span style={{ width: 26, fontSize: 14, fontWeight: 700, color: "var(--text-tertiary)" }}>{i + 1}</span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</div>
                    <div style={{ fontSize: 12.5, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.artists}</div>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{s.count}×</span>
                </button>
              ))}
            </div>
          </section>

          {/* Top artists */}
          <section>
            <h2 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 700 }}>Artis teratas</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {artists.map((a) => (
                <div key={a.artist} className="ly-shell-panel ly-glass" style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{a.artist}</span>
                  <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{a.count}×</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
