import { useListenStore } from "../store/listenStore";
import { usePlayerStore } from "../../player/store/playerStore";

/** Listen Together (LAN) — host/tamu sinkron playback di WiFi yang sama. */
export function ListenPage() {
  const { role, ip, lastFrom, startHost, startGuest, stop } = useListenStore();
  const { currentTrack, status } = usePlayerStore();
  const playing = status === "playing";

  return (
    <div style={{ padding: "24px 28px 32px", maxWidth: 900, display: "flex", flexDirection: "column", gap: 24 }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Listen Together</h1>
      <p style={{ margin: 0, color: "var(--text-tertiary)", fontSize: 13.5, lineHeight: 1.6 }}>
        Dengarkan lagu bareng di WiFi/hotspot yang sama — tanpa server eksternal.
        Satu perangkat jadi <b>host</b>, yang lain <b>ikut</b> dan otomatis sinkron.
      </p>

      {/* Status panel */}
      <div className="ly-shell-panel ly-glass" style={{ padding: "18px 20px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>
            {role === "host" ? "🎧 Kamu adalah host" : role === "guest" ? "📻 Mode ikut" : "Belum aktif"}
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-tertiary)", marginTop: 2 }}>
            {lastFrom ?? "Pilih peran di bawah."}
            {ip && role === "host" && ` · IP: ${ip}`}
          </div>
        </div>
        {currentTrack && (
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Sedang: {currentTrack.title} {playing ? "▶" : "⏸"}
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {!role && (
          <>
            <button className="ly-btn-primary" onClick={startHost}>Mulai sebagai host</button>
            <button className="ly-btn-ghost" onClick={startGuest}>Ikut (mendengar)</button>
          </>
        )}
        {role && (
          <button className="ly-btn-ghost" style={{ color: "var(--text-danger)" }} onClick={stop}>Hentikan</button>
        )}
      </div>

      {/* How-to */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14 }}>
        {[
          { t: "1. Host", d: "Pilih 'Mulai sebagai host'. Lyra membuka broadcast di jaringan lokalmu." },
          { t: "2. Ikut", d: "Di perangkat lain (WiFi/hotspot sama), pilih 'Ikut'. Lyra mendengar state host." },
          { t: "3. Sinkron", d: "Posisi, play/pause, dan volume tamu mengikuti host. Host mengontrol queue." },
        ].map((s) => (
          <div key={s.t} className="ly-shell-panel ly-glass" style={{ padding: "16px 18px" }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>{s.t}</div>
            <div style={{ fontSize: 13, color: "var(--text-tertiary)", lineHeight: 1.6 }}>{s.d}</div>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
        Catatan: mutu sinkronasi bergantung pada jaringan. Mode ini dirancang utk jaringan LAN/WiFi yang sama; tidak untuk internet.
      </div>
    </div>
  );
}
