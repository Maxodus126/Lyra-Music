// Lightweight toast system — global feedback (added, imported, failed, …).
import { create } from "zustand";

export type ToastKind = "info" | "success" | "error";

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastSlice {
  toasts: Toast[];
  show: (message: string, kind?: ToastKind) => void;
  dismiss: (id: number) => void;
}

let seq = 1;

export const useToastStore = create<ToastSlice>()((set, get) => ({
  toasts: [],
  show: (message, kind = "info") => {
    const id = seq++;
    set({ toasts: [...get().toasts, { id, message, kind }] });
    setTimeout(() => get().dismiss(id), 3200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div style={{ position: "fixed", bottom: "calc(var(--miniplayer-h) + 16px)", right: 16, zIndex: 500, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismiss(t.id)}
          style={{
            pointerEvents: "auto",
            background: "var(--bg-panel)",
            border: "1px solid var(--border-secondary)",
            borderRadius: "var(--radius-lg)",
            padding: "10px 16px",
            fontSize: 13,
            color: "var(--text-primary)",
            boxShadow: "0 12px 32px rgba(0,0,0,0.5)",
            cursor: "pointer",
            borderLeft: `3px solid ${t.kind === "error" ? "var(--accent-primary)" : t.kind === "success" ? "#3ddc84" : "var(--text-secondary)"}`,
            animation: "ly-toast-in 160ms ease-out",
          }}
        >
          <span style={{ marginRight: 6 }}>{t.kind === "error" ? "⚠" : t.kind === "success" ? "✓" : "ℹ"}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

export const useToast = () => useToastStore((s) => s.show);
