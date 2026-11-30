import { useEffect, useState } from "react";
import "./shared/styles/globals.css";
import { AppFrame } from "./features/navigation/ui/AppFrame";
import { HomePage } from "./features/library/ui/HomePage";
import { LibraryPage } from "./features/library/ui/LibraryPage";
import { SavedPage } from "./features/library/ui/SavedPage";
import { RecentlyAddedPage } from "./features/library/ui/RecentlyAddedPage";
import { StatsPage } from "./features/library/ui/StatsPage";
import { ListenPage } from "./features/listen/ui/ListenPage";
import { PlaylistsPage } from "./features/playlist/ui/PlaylistsPage";
import { SettingsModal } from "./features/settings/ui/SettingsModal";
import { ImportPlaylistModal } from "./features/import/ui/ImportPlaylistModal";
import { ImportUrlModal } from "./features/import/ui/ImportUrlModal";
import { AddToPlaylistDialog } from "./features/playlist/ui/AddToPlaylistDialog";
import { ContextMenu } from "./shared/ui/ContextMenu";
import { ShortcutHint } from "./shared/ui/ShortcutHint";
import { OfflinePage } from "./features/offline/ui/OfflinePage";
import { getPlayerEngine } from "./features/player/engine/playerEngine";
import { applyTheme, useThemeStore } from "./shared/theme/store";
import { useNavStore } from "./shared/nav/store";
import { usePlayerStore } from "./features/player/store/playerStore";

export default function App() {
  const mode = useThemeStore((s) => s.mode);
  const accent = useThemeStore((s) => s.accent);
  const view = useNavStore((s) => s.view);
  const settingsOpen = useNavStore((s) => s.settingsOpen);
  const [showHint, setShowHint] = useState(false);
  // Stable selectors (no fresh object each render — React 19 loops otherwise).
  const toggle = usePlayerStore((s) => s.toggle);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const setVolume = usePlayerStore((s) => s.setVolume);

  useEffect(() => {
    getPlayerEngine();
  }, []);

  useEffect(() => {
    applyTheme(mode, accent);
  }, [mode, accent]);

  // Global keyboard shortcuts (work anywhere in the app).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (isTyping) return;
      // Don't double-fire when a button is focused (native space activates it).
      if (e.key === " " && (target.tagName === "BUTTON" || target.tagName === "A")) return;

      switch (e.key) {
        case " ":
          e.preventDefault();
          toggle();
          break;
        case "ArrowRight":
          e.preventDefault();
          next();
          break;
        case "ArrowLeft":
          e.preventDefault();
          prev();
          break;
        case "ArrowUp":
          e.preventDefault();
          setVolume(Math.min(1, usePlayerStore.getState().volume + 0.1));
          break;
        case "ArrowDown":
          e.preventDefault();
          setVolume(Math.max(0, usePlayerStore.getState().volume - 0.1));
          break;
        case "s":
          toggleShuffle();
          break;
        case "r":
          cycleRepeat();
          break;
        case "?":
          setShowHint((o) => !o);
          break;
        case "/":
          e.preventDefault();
          useNavStore.getState().toggleSearch();
          break;
        case "Escape":
          useNavStore.getState().setSearchOpen(false);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, next, prev, toggleShuffle, cycleRepeat, setVolume]);

  return (
    <AppFrame>
      {view === "home" && <HomePage />}
      {view === "library" && <LibraryPage />}
      {view === "saved" && <SavedPage />}
      {view === "recent" && <RecentlyAddedPage />}
      {view === "playlists" && <PlaylistsPage />}
      {view === "offline" && <OfflinePage />}
      {view === "stats" && <StatsPage />}
      {view === "listen" && <ListenPage />}
      {settingsOpen && <SettingsModal />}
      <ImportPlaylistModal />
      <ImportUrlModal />
      <AddToPlaylistDialog />
      <ContextMenu />
      {showHint && <ShortcutHint />}
    </AppFrame>
  );
}
