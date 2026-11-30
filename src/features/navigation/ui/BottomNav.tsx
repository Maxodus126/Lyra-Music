import { Home7Regular, BookmarksRegular, Music2Regular, Search3Regular, Settings4Regular } from "@mingcute/react/core-regular";
import { useNavStore } from "../../../shared/nav/store";

/** Mobile bottom navigation (ala zyx/Auralys) — shown on narrow screens. */
export function BottomNav() {
  const { view, setView, toggleSearch, openSettings, searchOpen } = useNavStore();

  const item = (active: boolean, label: string, Icon: typeof Home7Regular, onClick: () => void, aria: string) => (
    <button
      aria-label={aria}
      onClick={onClick}
      style={{
        flex: 1,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        background: "transparent",
        border: "none",
        cursor: "pointer",
        color: active ? "var(--accent-primary)" : "var(--text-secondary)",
      }}
    >
      <Icon size={22} />
      <span style={{ fontSize: 10, fontWeight: active ? 700 : 500, whiteSpace: "nowrap" }}>{label}</span>
    </button>
  );

  return (
    <nav
      className="ly-shell-panel ly-glass"
      style={{
        height: "calc(56px + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
        display: "flex",
        alignItems: "stretch",
        borderRadius: "var(--radius-xl)",
        flexShrink: 0,
      }}
    >
      {item(view === "home", "Beranda", Home7Regular, () => setView("home"), "Beranda")}
      {item(view === "library", "Library", BookmarksRegular, () => setView("library"), "Library")}
      {item(view === "playlists", "Playlist", Music2Regular, () => setView("playlists"), "Playlist")}
      {item(searchOpen, "Cari", Search3Regular, toggleSearch, "Cari")}
      {item(false, "Atur", Settings4Regular, openSettings, "Pengaturan")}
    </nav>
  );
}
