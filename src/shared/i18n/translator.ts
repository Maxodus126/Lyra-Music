// Synchronous flat-dict translator (mirrors Liner's pragmatic i18n).
export type LocaleId = "id" | "en";

export type Dict = Record<string, string>;

export function flatten(nested: Record<string, unknown>, prefix = ""): Dict {
  const out: Dict = {};
  for (const [key, val] of Object.entries(nested)) {
    const k = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === "object") {
      Object.assign(out, flatten(val as Record<string, unknown>, k));
    } else if (typeof val === "string") {
      out[k] = val;
    }
  }
  return out;
}

export function createTranslator(dict: Dict, fallback: Dict) {
  return {
    t(key: string, vars?: Record<string, string | number>): string {
      let s = dict[key] ?? fallback[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          s = s.replaceAll(`{${k}}`, String(v));
        }
      }
      return s;
    },
  };
}
