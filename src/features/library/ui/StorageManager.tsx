import { DeleteRegular } from "@mingcute/react/core-regular";
import { useLibraryStore } from "../store/libraryStore";
import { clearAudioCache } from "../../../shared/storage/audioCache";
import { useToast } from "../../../shared/ui/toast";

const fmtDuration = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Storage / cache panel — local track count + IndexedDB cache clear. */
export function StorageManager() {
  const tracks = useLibraryStore((s) => s.tracks);
  const show = useToast();

  const totalMs = tracks.reduce((a, t) => a + t.durationMs, 0);

  const clearCache = async () => {
    try {
      await clearAudioCache();
      show("Cache audio dibersihkan", "success");
    } catch (e) {
      show(`Gagal membersihkan cache: ${String(e)}`, "error");
    }
  };

  return (
    <div style={{ borderTop: "1px solid var(--border-primary)", paddingTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          <div style={{ color: "var(--text-primary)", fontWeight: 600, marginBottom: 2 }}>Penyimpanan</div>
          <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
            {tracks.length} track lokal • total {fmtDuration(totalMs)}
          </div>
        </div>
        <button className="ly-btn-ghost" onClick={clearCache} style={{ flexShrink: 0 }}>
          <DeleteRegular size={15} /> Hapus cache audio
        </button>
      </div>
    </div>
  );
}
