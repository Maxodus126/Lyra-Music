import { useEffect, useMemo } from "react";
import { PlayRegular } from "@mingcute/react/core-regular";
import { HeartFilled } from "@mingcute/react/core-filled";
import { useLibraryStore } from "../store/libraryStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { useNavStore } from "../../../shared/nav/store";
import { useStatsStore, streak, topSongs } from "../store/statsStore";
import { TrackCard } from "../../../shared/ui/TrackCard";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 4 || h >= 21) return "Selamat malam";
  if (h < 12) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
};

/** Home — greeting + streak + section grid (ala Auralys home). */
export function HomePage() {
  const { tracks, liked } = useLibraryStore();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const setView = useNavStore((s) => s.setView);
  const events = useStatsStore((s) => s.events);

  useEffect(() => {
    useLibraryStore.getState().refresh();
  }, []);

  const saved = useMemo(() => tracks.filter((t) => liked.includes(t.id)), [tracks, liked]);
  const st = useMemo(() => streak(events), [events]);
  const top = useMemo(() => topSongs(events, 8), [events]);
  const topTracks = useMemo(
    () => top.map((s) => tracks.find((t) => t.title === s.title)!).filter(Boolean),
    [top, tracks],
  );

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 1100, display: "flex", flexDirection: "column", gap: 26 }}>
      {/* Greeting + streak */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <h1 style={{ margin: 0, fontSize: "var(--fs-pagetitle)", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
            {greeting()}
          </h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-secondary)", fontSize: 14 }}>
            {tracks.length} track lokal • offline-first • pemutar premium
          </p>
        </div>
        {events.length > 0 && (
          <div className="ly-shell-panel ly-glass" style={{ padding: "12px 18px", display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ fontSize: 30, fontWeight: 800, color: "var(--accent-primary)" }}>{st.current}</div>
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}>
              <span style={{ fontSize: 12.5, color: "var(--text-tertiary)" }}>Streak hari ini</span>
              <span style={{ fontSize: 11.5, color: "var(--text-tertiary)" }}>terpanjang {st.longest} hari</span>
            </div>
            <button className="ly-btn-ghost" style={{ height: 30, fontSize: 12 }} onClick={() => setView("stats")}>Statistik</button>
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 10 }}>
        {tracks.length > 0 && (
          <button className="ly-btn-primary" onClick={() => playTrack(tracks[0], tracks)}>
            <PlayRegular size={14} /> Putar semua
          </button>
        )}
        <button className="ly-btn-ghost" onClick={() => setView("library")}>Impor audio</button>
      </div>

      {/* Quick picks: top played */}
      {topTracks.length > 0 && (
        <section>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: "var(--fs-section)", fontWeight: 700 }}>Sering diputar</h2>
            <button className="ly-link-btn" style={{ marginLeft: "auto" }} onClick={() => setView("stats")}>Lihat statistik</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(172px, 1fr))", gap: 18 }}>
            {topTracks.map((t) => (
              <TrackCard key={t!.id} track={t!} onClick={(tt) => playTrack(tt, tracks)} />
            ))}
          </div>
        </section>
      )}

      {/* Liked section */}
      {saved.length > 0 && (
        <section>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <HeartFilled size={16} style={{ color: "var(--accent-primary)" }} />
            <h2 style={{ margin: 0, fontSize: "var(--fs-section)", fontWeight: 700 }}>Disukai</h2>
            <span style={{ fontSize: 12.5, color: "var(--text-tertiary)" }}>{saved.length} track</span>
          </div>
          <div style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 6 }}>
            {saved.map((t) => (
              <div key={t.id} style={{ width: 172, flexShrink: 0 }}>
                <TrackCard track={t} liked onClick={(tt) => playTrack(tt, saved)} queue={saved} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All tracks */}
      <section>
        <h2 style={{ margin: "0 0 12px", fontSize: "var(--fs-section)", fontWeight: 700 }}>Semua track</h2>
        {tracks.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(172px, 1fr))", gap: 18 }}>
            {tracks.map((t) => (
              <TrackCard key={t.id} track={t} onClick={(tt) => playTrack(tt, tracks)} />
            ))}
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "80px 20px", color: "var(--text-tertiary)" }}>
            <p style={{ fontSize: 16, fontWeight: 500, marginBottom: 4 }}>Library masih kosong</p>
            <p style={{ fontSize: 13, marginBottom: 16 }}>Impor file audio dari komputer atau tambah dari tautan playlist untuk memulai.</p>
            <button className="ly-btn-primary" onClick={() => setView("library")}>Impor audio</button>
          </div>
        )}
      </section>
    </div>
  );
}
