// Context menu state — one floating menu at a time, driven by right-click on
// track cards, playlist rows, and other list items.
import { create } from "zustand";
import type { Track } from "../types/track";

export type ContextMenuAction =
  | "play"
  | "add-to-playlist"
  | "toggle-like"
  | "remove-from-library";

interface ContextMenuSlice {
  open: boolean;
  x: number;
  y: number;
  track: Track | null;
  actions: ContextMenuAction[];
  openMenu: (x: number, y: number, track: Track, actions?: ContextMenuAction[]) => void;
  closeMenu: () => void;
}

export const useContextMenu = create<ContextMenuSlice>()((set) => ({
  open: false,
  x: 0,
  y: 0,
  track: null,
  actions: ["play", "add-to-playlist", "toggle-like", "remove-from-library"],

  openMenu: (x, y, track, actions) =>
    set({ open: true, x, y, track, actions: actions ?? ["play", "add-to-playlist", "toggle-like", "remove-from-library"] }),

  closeMenu: () => set({ open: false, track: null }),
}));
