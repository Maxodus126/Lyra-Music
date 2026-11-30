// Equalizer bands + presets (mengikuti Auralys/Metrolist 10-band graphic EQ).
export const EQ_BANDS = [
  { id: "31", label: "31", freq: 31 },
  { id: "62", label: "62", freq: 62 },
  { id: "125", label: "125", freq: 125 },
  { id: "250", label: "250", freq: 250 },
  { id: "500", label: "500", freq: 500 },
  { id: "1k", label: "1k", freq: 1000 },
  { id: "2k", label: "2k", freq: 2000 },
  { id: "4k", label: "4k", freq: 4000 },
  { id: "8k", label: "8k", freq: 8000 },
  { id: "16k", label: "16k", freq: 16000 },
] as const;

export type EqBandId = (typeof EQ_BANDS)[number]["id"];
export type EqGains = Record<string, number>;

export const EQ_ZERO: EqGains = Object.fromEntries(EQ_BANDS.map((b) => [b.id, 0]));

export type EqPreset = { id: string; label: string; gains: EqGains };

/** Parse profil equalizer parametrik (AutoEQ-style) → gain 10-band.
     Format: { preamp?, filters: [{ type, freq, gain, q? }] } */
export function parametricToGains(jsonText: string): EqGains {
  const data = JSON.parse(jsonText);
  const filters: { type?: string; freq?: number; gain?: number; q?: number }[] =
    Array.isArray(data.filters) ? data.filters : [];
  const gains: EqGains = { ...EQ_ZERO };
  for (const f of filters) {
    if (typeof f.freq !== "number") continue;
    const g = typeof f.gain === "number" ? f.gain : 0;
    if (Math.abs(g) < 0.5) continue; // abai filter datar
    if (f.type === "lowshelf" && f.freq < 400) {
      // arahkan ke band rendah
      gains["31"] = Math.max(-12, Math.min(12, (gains["31"] ?? 0) + g));
      gains["62"] = Math.max(-12, Math.min(12, (gains["62"] ?? 0) + g * 0.7));
      continue;
    }
    if (f.type === "highshelf" && f.freq > 4000) {
      gains["16k"] = Math.max(-12, Math.min(12, (gains["16k"] ?? 0) + g));
      gains["8k"] = Math.max(-12, Math.min(12, (gains["8k"] ?? 0) + g * 0.7));
      continue;
    }
    // peaking → band terdekat
    let best: string = EQ_BANDS[0].id;
    let bestDist = Infinity;
    for (const b of EQ_BANDS) {
      const d = Math.abs(b.freq - f.freq);
      if (d < bestDist) { bestDist = d; best = b.id; }
    }
    gains[best] = Math.max(-12, Math.min(12, (gains[best] ?? 0) + g));
  }
  return gains;
}

export const EQ_PRESETS: EqPreset[] = [
  { id: "flat", label: "Flat", gains: EQ_ZERO },
  { id: "bass", label: "Bass boost", gains: { "31": 7, "62": 6, "125": 4, "250": 2, "500": 1, "1k": 0, "2k": -1, "4k": -1, "8k": 0, "16k": 0 } },
  { id: "treble", label: "Treble boost", gains: { "31": 0, "62": 0, "125": -1, "250": -1, "500": 0, "1k": 1, "2k": 2, "4k": 4, "8k": 6, "16k": 7 } },
  { id: "vocal", label: "Clear vocals", gains: { "31": -2, "62": -1, "125": 0, "250": 2, "500": 4, "1k": 5, "2k": 4, "4k": 2, "8k": 0, "16k": -1 } },
  { id: "pop", label: "Pop", gains: { "31": -1, "62": 1, "125": 3, "250": 4, "500": 3, "1k": 0, "2k": -1, "4k": -1, "8k": 1, "16k": 2 } },
  { id: "rock", label: "Rock", gains: { "31": 5, "62": 4, "125": 3, "250": 1, "500": -1, "1k": -1, "2k": 1, "4k": 3, "8k": 4, "16k": 5 } },
  { id: "jazz", label: "Jazz", gains: { "31": 3, "62": 2, "125": 1, "250": 2, "500": 2, "1k": 1, "2k": 0, "4k": 1, "8k": 2, "16k": 3 } },
  { id: "classical", label: "Classical", gains: { "31": 4, "62": 3, "125": 2, "250": 0, "500": -1, "1k": -1, "2k": 0, "4k": 2, "8k": 3, "16k": 4 } },
  { id: "dance", label: "Dance", gains: { "31": 6, "62": 5, "125": 3, "250": 1, "500": 0, "1k": -1, "2k": -1, "4k": 0, "8k": 1, "16k": 2 } },
  { id: "acoustic", label: "Acoustic", gains: { "31": 3, "62": 2, "125": 1, "250": 0, "500": 1, "1k": 2, "2k": 3, "4k": 2, "8k": 1, "16k": 1 } },
];
