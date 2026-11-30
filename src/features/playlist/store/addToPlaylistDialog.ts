// Controls the global "add track to playlist" dialog (single track at a time).
import { create } from "zustand";

interface AddDialogSlice {
  trackId: string | null;
  open: (trackId: string) => void;
  close: () => void;
}

export const useAddToPlaylist = create<AddDialogSlice>()((set) => ({
  trackId: null,
  open: (trackId) => set({ trackId }),
  close: () => set({ trackId: null }),
}));
