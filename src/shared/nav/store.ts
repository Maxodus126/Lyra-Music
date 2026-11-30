// Lightweight view routing (no router dep) — mirrors Liner's page set.
import { create } from "zustand";

export type LyraView = "home" | "library" | "playlists" | "saved" | "recent" | "offline" | "stats" | "listen";

interface NavSlice {
  view: LyraView;
  settingsOpen: boolean;
  searchOpen: boolean;
  queueOpen: boolean;
  fullscreen: boolean;
  ambient: boolean;
  sidebarExpanded: boolean;
  toggleSidebar: () => void;
  setView: (v: LyraView) => void;
  openSettings: () => void;
  closeSettings: () => void;
  toggleSearch: () => void;
  setSearchOpen: (open: boolean) => void;
  toggleQueue: () => void;
  setQueueOpen: (open: boolean) => void;
  openFullscreen: () => void;
  closeFullscreen: () => void;
  openAmbient: () => void;
  closeAmbient: () => void;
}

export const useNavStore = create<NavSlice>()((set, get) => ({
  view: "library",
  settingsOpen: false,
  searchOpen: false,
  queueOpen: false,
  fullscreen: false,
  ambient: false,
  sidebarExpanded: true,

  toggleSidebar: () => set({ sidebarExpanded: !get().sidebarExpanded }),
  setView: (view) => set({ view, searchOpen: false }),
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  toggleSearch: () => set({ searchOpen: !get().searchOpen, queueOpen: false }),
  setSearchOpen: (open) => set({ searchOpen: open }),
  toggleQueue: () => set({ queueOpen: !get().queueOpen, searchOpen: false }),
  setQueueOpen: (open) => set({ queueOpen: open }),
  openFullscreen: () => set({ fullscreen: true, queueOpen: false, searchOpen: false }),
  closeFullscreen: () => set({ fullscreen: false }),
  openAmbient: () => set({ ambient: true, fullscreen: false, queueOpen: false, searchOpen: false }),
  closeAmbient: () => set({ ambient: false }),
}));
