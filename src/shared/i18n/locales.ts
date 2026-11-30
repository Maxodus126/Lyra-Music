import type { Dict, LocaleId } from "./translator";
import { flatten } from "./translator";

// Compact starter locales — expand per feature as Lyra grows.
const id: Record<string, unknown> = {
  common: { import: "Impor file audio", play: "Putar", pause: "Jeda" },
  library: {
    title: "Library",
    empty: "Belum ada track. Impor file lokal.",
    noLyrics: "Belum ada lirik untuk track ini.",
  },
  player: { noTrack: "Tidak ada track", seek: "Seek", volume: "Volume" },
  nav: { library: "Library", saved: "Saved", settings: "Pengaturan" },
};

const en: Record<string, unknown> = {
  common: { import: "Import audio files", play: "Play", pause: "Pause" },
  library: {
    title: "Library",
    empty: "No tracks yet. Import local files.",
    noLyrics: "No lyrics for this track yet.",
  },
  player: { noTrack: "No track", seek: "Seek", volume: "Volume" },
  nav: { library: "Library", saved: "Saved", settings: "Settings" },
};

const enFlat: Dict = flatten(en as Record<string, unknown>);

export const LOCALES: Record<LocaleId, { dict: Dict; label: string }> = {
  id: { dict: flatten(id as Record<string, unknown>), label: "Bahasa Indonesia" },
  en: { dict: enFlat, label: "English" },
};

export const DEFAULT_LOCALE: LocaleId = "id";
