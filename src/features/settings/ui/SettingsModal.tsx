import { useState } from "react";
import { Modal } from "../../../shared/ui/Modal";
import { useNavStore } from "../../../shared/nav/store";
import { useThemeStore, ACCENTS, type AccentKey } from "../../../shared/theme/store";
import { useTranslator } from "../../../shared/i18n/useTranslator";
import { useLibraryStore } from "../../library/store/libraryStore";
import { useScrobbleStore } from "../../library/store/scrobbleStore";
import { StorageManager } from "../../library/ui/StorageManager";

const ACCENT_LABEL: Record<AccentKey, string> = {
  violet: "Violet",
  cyan: "Cyan",
  rose: "Rose",
  amber: "Amber",
};

/** Settings — theme, accent, locale, storage info (glass). */
export function SettingsModal() {
  const closeSettings = useNavStore((s) => s.closeSettings);
  const { mode, setMode, accent, setAccent } = useThemeStore();
  const { locale, setLocale } = useTranslator();
  const tracks = useLibraryStore((s) => s.tracks);
  const scrobble = useScrobbleStore();
  const [validating, setValidating] = useState(false);

  return (
    <Modal onClose={closeSettings} title="Pengaturan">
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ paddingBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 10 }}>Tampilan</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(["dark", "light", "liquid", "horizon"] as const).map((m) => (
              <button key={m} className={`ly-btn-ghost ${mode === m ? "ly-icon-btn--active" : ""}`} onClick={() => setMode(m)}>
                {m === "dark" ? "🌙 Gelap" : m === "light" ? "☀️ Terang" : m === "liquid" ? "💎 Liquid Glass" : "🎧 Horizon"}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
            {(Object.keys(ACCENTS) as AccentKey[]).map((k) => (
              <button
                key={k}
                title={ACCENT_LABEL[k]}
                aria-label={`Aksen ${ACCENT_LABEL[k]}`}
                onClick={() => setAccent(k)}
                style={{
                  width: 26, height: 26, borderRadius: "50%", cursor: "pointer",
                  background: `linear-gradient(135deg, ${ACCENTS[k].a}, ${ACCENTS[k].b})`,
                  border: accent === k ? "2px solid var(--text-primary)" : "2px solid var(--border-secondary)",
                  boxShadow: accent === k ? `0 0 0 3px ${ACCENTS[k].glow}` : undefined,
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ paddingBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 10 }}>Bahasa</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className={`ly-btn-ghost ${locale === "id" ? "ly-icon-btn--active" : ""}`} onClick={() => setLocale("id")}>Indonesia</button>
            <button className={`ly-btn-ghost ${locale === "en" ? "ly-icon-btn--active" : ""}`} onClick={() => setLocale("en")}>English</button>
          </div>
        </div>

        <div style={{ paddingBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 10 }}>Scrobble</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <button
              className={`ly-btn-ghost ${scrobble.enabled ? "ly-icon-btn--active" : ""}`}
              onClick={() => scrobble.setEnabled(!scrobble.enabled)}
              disabled={!scrobble.token.trim()}
              style={{ opacity: scrobble.token.trim() ? 1 : 0.5 }}
            >
              {scrobble.enabled ? "Aktif" : "Nonaktif"}
            </button>
            <span style={{ fontSize: 11.5, color: "var(--text-tertiary)" }}>ListenBrainz • gratis</span>
          </div>
          <input
            type="password"
            value={scrobble.token}
            onChange={(e) => scrobble.setToken(e.target.value)}
            placeholder="Token ListenBrainz (listenbrainz.org/settings/)"
            style={{ width: "100%", padding: "9px 12px", fontSize: 13, marginBottom: 8 }}
          />
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              className="ly-btn-ghost"
              style={{ height: 32, fontSize: 12.5 }}
              disabled={validating || !scrobble.token.trim()}
              onClick={async () => { setValidating(true); await scrobble.validateToken(); setValidating(false); }}
            >
              {validating ? "Memvalidasi…" : "Validasi token"}
            </button>
            {scrobble.userName && (
              <span style={{ fontSize: 12, color: "var(--accent-primary)" }}>✓ {scrobble.userName}</span>
            )}
            {!scrobble.userName && scrobble.token.trim() && (
              <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>belum divalidasi</span>
            )}
          </div>
        </div>

        <div style={{ paddingTop: 8, borderTop: "1px solid var(--border-primary)" }}>
          <StorageManager />
        </div>

        <div style={{ fontSize: 12.5, color: "var(--text-tertiary)", lineHeight: 1.6 }}>
          <p style={{ margin: "0 0 4px" }}>Library: {tracks.length} track lokal</p>
          <p style={{ margin: 0 }}>Lyra v0.1.0 — offline-first media player</p>
        </div>
      </div>
    </Modal>
  );
}
