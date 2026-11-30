import { useEffect, type ReactNode } from "react";

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't close while the user is typing inside an input/textarea.
      const el = document.activeElement;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);
      if (e.key === "Escape" && !typing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ly-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ly-modal">
        {title && <h2 style={{ margin: "0 0 16px", fontSize: 18, fontWeight: 600 }}>{title}</h2>}
        {children}
      </div>
    </div>
  );
}
