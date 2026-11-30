import { useEffect, useRef, useState } from "react";
import { usePlayerStore } from "../store/playerStore";
import { getAudioElement } from "../engine/playerEngine";
import { EQ_BANDS, EQ_PRESETS, parametricToGains } from "../lib/eqPresets";

/**
 * Web Audio equalizer — 10-band graphic EQ (Auralys/Metrolist style).
 * Graph built once (audio → 10 peaking filters → destination). Toggling only
 * zeroes gains, so the element is never left disconnected (which would silence).
 */
export function Equalizer() {
  const eqEnabled = usePlayerStore((s) => s.eqEnabled);
  const eqGains = usePlayerStore((s) => s.eqGains);
  const eqPreset = usePlayerStore((s) => s.eqPreset);
  const setEq = usePlayerStore((s) => s.setEq);
  const toggleEq = usePlayerStore((s) => s.toggleEq);
  const applyEqPreset = usePlayerStore((s) => s.applyEqPreset);
  const [presetOpen, setPresetOpen] = useState(false);
  const [importErr, setImportErr] = useState<string | null>(null);
  const builtRef = useRef(false);
  const filtersRef = useRef<Map<string, BiquadFilterNode>>(new Map());
  const acRef = useRef<AudioContext | null>(null);

  const importProfile = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const gains = parametricToGains(String(reader.result));
          applyEqPreset("flat");
          (Object.keys(gains) as (keyof typeof gains)[]).forEach((band) => setEq(String(band), gains[band]));
          setImportErr(null);
        } catch {
          setImportErr("File profil tidak valid (butuh JSON filters[]).");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  useEffect(() => {
    if (builtRef.current || !eqEnabled) return;
    const audio = getAudioElement();
    if (!audio) return;
    try {
      const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = ac.createMediaElementSource(audio);
      let node: AudioNode = source;
      for (const b of EQ_BANDS) {
        const f = ac.createBiquadFilter();
        f.type = "peaking";
        f.frequency.value = b.freq;
        f.Q.value = 1.3;
        f.gain.value = 0;
        filtersRef.current.set(b.id, f);
        node.connect(f);
        node = f;
      }
      node.connect(ac.destination);
      acRef.current = ac;
      builtRef.current = true;
    } catch {
      builtRef.current = true;
    }
  }, [eqEnabled]);

  useEffect(() => {
    for (const [id, f] of filtersRef.current) {
      f.gain.value = eqEnabled ? (eqGains[id] ?? 0) : 0;
    }
  }, [eqEnabled, eqGains]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 320 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 600 }}>Equalizer</span>
        <button
          className={`ly-btn-ghost ${eqEnabled ? "ly-icon-btn--active" : ""}`}
          style={{ height: 28, fontSize: 12, padding: "0 12px" }}
          onClick={toggleEq}
        >
          {eqEnabled ? "Aktif" : "Nonaktif"}
        </button>
        <div style={{ flex: 1 }} />
        <button className="ly-btn-ghost" style={{ height: 28, fontSize: 12, padding: "0 12px" }} onClick={importProfile} title="Impor profil AutoEQ (JSON filters[])">
          Impor profil
        </button>
        <div style={{ position: "relative" }}>
          <button className="ly-btn-ghost" style={{ height: 28, fontSize: 12, padding: "0 12px" }} onClick={() => setPresetOpen((o) => !o)}>
            Preset: {EQ_PRESETS.find((p) => p.id === eqPreset)?.label ?? "Kustom"}
            {eqPreset === "custom" ? " ✎" : " ▾"}
          </button>
          {presetOpen && (
            <>
              <div style={{ position: "fixed", inset: 0, zIndex: 90 }} onClick={() => setPresetOpen(false)} />
              <div style={{ position: "absolute", right: 0, top: 36, zIndex: 91, background: "var(--bg-panel)", border: "1px solid var(--border-secondary)", borderRadius: "var(--radius-lg)", padding: 6, minWidth: 160, boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}>
                {EQ_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { applyEqPreset(p.id); setPresetOpen(false); }}
                    style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: "var(--radius-md)", fontSize: 13, background: eqPreset === p.id ? "var(--fill-hover)" : "transparent", fontWeight: eqPreset === p.id ? 600 : 400 }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, alignItems: "flex-end", justifyContent: "space-between" }}>
        {EQ_BANDS.map((b) => (
          <div key={b.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flex: 1 }}>
            <span style={{ fontSize: 9, color: "var(--text-tertiary)" }}>{eqGains[b.id] ?? 0}</span>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={eqGains[b.id] ?? 0}
              disabled={!eqEnabled}
              style={{ height: 110, width: 8, writingMode: "vertical-lr", direction: "rtl", opacity: eqEnabled ? 1 : 0.4 }}
              onChange={(e) => setEq(b.id, Number(e.target.value))}
            />
            <span style={{ fontSize: 9.5, color: "var(--text-tertiary)" }}>{b.label}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, color: "var(--text-tertiary)" }}>
        <span>-12 dB</span><span>0</span><span>+12 dB</span>
      </div>
      {importErr && (
        <div style={{ fontSize: 11.5, color: "var(--text-danger)", marginTop: 2 }}>{importErr}</div>
      )}
    </div>
  );
}
