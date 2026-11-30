import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createTranslator, type Dict, type LocaleId } from "./translator";
import { LOCALES, DEFAULT_LOCALE } from "./locales";

interface LocaleSlice {
  locale: LocaleId;
  setLocale: (l: LocaleId) => void;
}

export const useLocaleStore = create<LocaleSlice>()(
  persist(
    (set) => ({
      locale: DEFAULT_LOCALE,
      setLocale: (locale) => set({ locale }),
    }),
    { name: "lyra_locale" },
  ),
);

/** Reactive translator — re-renders when the locale changes. */
export function useTranslator() {
  const locale = useLocaleStore((s) => s.locale);
  const current = LOCALES[locale];
  const en = LOCALES.en;
  const t = createTranslator(current.dict, en.dict).t;
  return { locale, t, setLocale: useLocaleStore((s) => s.setLocale) };
}

export type T = (key: string, vars?: Record<string, string | number>) => string;
export type { Dict };
