import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemeMode = "light" | "dark" | "liquid" | "horizon";

export type AccentKey = "violet" | "cyan" | "rose" | "amber";

export const ACCENTS: Record<AccentKey, { a: string; b: string; glow: string }> = {
  violet: { a: "#8b5cf6", b: "#22d3ee", glow: "rgba(139, 92, 246, 0.35)" },
  cyan: { a: "#06b6d4", b: "#8b5cf6", glow: "rgba(6, 182, 212, 0.35)" },
  rose: { a: "#f43f5e", b: "#f59e0b", glow: "rgba(244, 63, 94, 0.35)" },
  amber: { a: "#f59e0b", b: "#8b5cf6", glow: "rgba(245, 158, 11, 0.35)" },
};

export function applyTheme(mode: ThemeMode, accent: AccentKey) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  const c = ACCENTS[accent];
  if (c) {
    root.style.setProperty("--accent-primary", c.a);
    root.style.setProperty("--accent-secondary", c.b);
    root.style.setProperty("--brand-gradient", `linear-gradient(135deg, ${c.a} 0%, ${c.b} 100%)`);
    root.style.setProperty("--brand-text", `linear-gradient(135deg, #ffffff 0%, ${c.a} 60%, ${c.b} 100%)`);
    root.style.setProperty("--border-accent", c.glow);
  }
}

interface ThemeSlice {
  mode: ThemeMode;
  accent: AccentKey;
  toggle: () => void;
  setMode: (m: ThemeMode) => void;
  setAccent: (a: AccentKey) => void;
}

export const useThemeStore = create<ThemeSlice>()(
  persist(
    (set, get) => ({
      mode: "liquid",
      accent: "violet",
      setMode: (mode) => set({ mode }),
      setAccent: (accent) => set({ accent }),
      toggle: () => {
        const order: ThemeMode[] = ["dark", "light", "liquid", "horizon"];
        set({ mode: order[(order.indexOf(get().mode) + 1) % order.length] });
      },
    }),
    { name: "lyra_theme" },
  ),
);