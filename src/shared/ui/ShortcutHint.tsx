import { useState, useEffect } from "react";

const SHORTCUTS: { key: string; label: string }[] = [
  { key: "Space", label: "Putar / Jeda" },
  { key: "→", label: "Lagu berikutnya" },
  { key: "←", label: "Lagu sebelumnya" },
  { key: "↑ / ↓", label: "Naikkan / turunkan volume" },
  { key: "s", label: "Acak (shuffle)" },
  { key: "r", label: "Ulangi (repeat)" },
  { key: "/", label: "Cari" },
  { key: "Esc", label: "Tutup pencarian" },
  { key: "?", label: "Buka / tutup petunjuk ini" },
];

export function ShortcutHint() {
  const [hintOpen, setHintOpen] = useState(false);

  useEffect(() => {
    if (!hintOpen) return;
    const t = setTimeout(() => setHintOpen(false), 4000);
    return () => clearTimeout(t);
  }, [hintOpen]);

  if (!hintOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        zIndex: 5000,
        background: "var(--bg-panel)",
        border: "1px solid var(--border-secondary)",
        borderRadius: "var(--radius-xl)",
        padding: "24px 32px",
        boxShadow: "0 32px 96px rgba(0,0,0,0.7)",
        animation: "ly-fade-in 150ms ease-out, ly-slide-up 240ms cubic-bezier(0.22,1,0.36,1)",
        minWidth: 260,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 16 }}>
        Shortcut keyboard
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "44px 1fr", gap: 10, rowGap: 8 }}>
        {SHORTCUTS.map(({ key, label }) => (
          <div key={key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 26,
                height: 24,
                borderRadius: 6,
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-tertiary)",
                color: "var(--text-primary)",
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "monospace",
                userSelect: "none",
              }}
            >
              {key}
            </span>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{label}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14, fontSize: 11, color: "var(--text-tertiary)", textAlign: "right" }}>
        Tutup otomatis dalam 4 detik
      </div>
    </div>
  );
}
