import { Home7Regular, Search3Regular, BookmarksRegular, Settings4Regular, Music2Regular, HeartRegular, TimelineRegular, CloudOffRegular, LayoutLeftbarCloseRegular, LayoutLeftbarOpenRegular, ChartBarRegular, Group2Regular } from "@mingcute/react/core-regular";
import { useNavStore, type LyraView } from "../../../shared/nav/store";
import { Tooltip } from "../../../shared/ui/Tooltip";

const NAV: { id: LyraView; label: string; Icon: typeof Home7Regular }[] = [
  { id: "home", label: "Beranda", Icon: Home7Regular },
  { id: "library", label: "Library", Icon: BookmarksRegular },
  { id: "playlists", label: "Playlist", Icon: Music2Regular },
  { id: "saved", label: "Disimpan", Icon: HeartRegular },
  { id: "recent", label: "Baru Ditambahkan", Icon: TimelineRegular },
  { id: "offline", label: "Offline", Icon: CloudOffRegular },
  { id: "stats", label: "Statistik", Icon: ChartBarRegular },
  { id: "listen", label: "Bareng", Icon: Group2Regular },
];

const GROUPS: { label: string; ids: LyraView[] }[] = [
  { label: "Koleksi", ids: ["home", "library", "playlists", "saved"] },
  { label: "Lainnya", ids: ["recent", "offline", "stats", "listen"] },
];

/** Labeled, collapsible sidebar (Spotify-style) — glass panel, tooltips when collapsed. */
export function Sidebar() {
  const { view, setView, toggleSearch, searchOpen, openSettings, sidebarExpanded, toggleSidebar } = useNavStore();

  // Collapsed: icon-only rail. Expanded: icons + labels.
  const w = sidebarExpanded ? "var(--sidebar-w-expanded)" : "var(--sidebar-w)";

  const item = (active: boolean, icon: React.ReactNode, label: string, onClick: () => void, aria: string) => (
    <button
      className={active ? "ly-nav-item ly-nav-item--active" : "ly-nav-item"}
      onClick={onClick}
      aria-label={aria}
      style={{ justifyContent: sidebarExpanded ? "flex-start" : "center" }}
    >
      {icon}
      {sidebarExpanded && <span className="ly-nav-label">{label}</span>}
    </button>
  );

  return (
    <div style={{ height: "100%", width: w, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, transition: "width 220ms ease" }}>
      <div className="ly-shell-panel ly-sidebar" style={{ width: "100%", flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6, padding: "14px 10px", background: "var(--bg-glass)", backdropFilter: "blur(20px)", borderRadius: "var(--radius-xl)" }}>
        {/* Logo + collapse toggle */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 4px 10px" }}>
          {sidebarExpanded ? (
            <Tooltip content="Lyra">
              <img src="/logo.png" alt="Lyra" width={30} height={30} className="h-[30px] w-[30px] object-contain theme-logo invert dark:invert-0 select-none" draggable={false} />
            </Tooltip>
          ) : (
            <Tooltip content="Lyra">
              <img src="/logo.png" alt="Lyra" width={26} height={26} className="h-[26px] w-[26px] object-contain theme-logo invert dark:invert-0 select-none" draggable={false} />
            </Tooltip>
          )}
          <Tooltip content={sidebarExpanded ? "Ciutkan" : "Perluas"}>
            <button className="ly-icon-btn" onClick={toggleSidebar} aria-label={sidebarExpanded ? "Ciutkan" : "Perluas"}>
              {sidebarExpanded ? <LayoutLeftbarCloseRegular size={18} /> : <LayoutLeftbarOpenRegular size={18} />}
            </button>
          </Tooltip>
        </div>

        {GROUPS.map((g) => (
          <div key={g.label} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {sidebarExpanded && <div className="ly-nav-group-label">{g.label}</div>}
            {g.ids.map((id) => {
              const { label, Icon } = NAV.find((n) => n.id === id)!;
              const active = view === id;
              return (
                <Tooltip key={id} content={label}>
                  {item(active, <Icon size={24} />, label, () => setView(id), label)}
                </Tooltip>
              );
            })}
          </div>
        ))}

        <div style={{ height: 1, background: "var(--border-primary)", margin: "4px 2px" }} />

        {item(searchOpen, <Search3Regular size={24} />, "Cari", toggleSearch, "Cari")}

        <div style={{ flex: 1 }} />

        {item(false, <Settings4Regular size={24} />, "Pengaturan", openSettings, "Pengaturan")}
      </div>
    </div>
  );
}
