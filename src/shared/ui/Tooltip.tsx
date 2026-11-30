import { useRef, useState, type ReactNode } from "react";

/** Minimal CSS tooltip, right-side for the icon sidebar (like Liner). */
export function Tooltip({ content, children, side = "right" }: { content: string; children: ReactNode; side?: "right" | "top" }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);

  const show = () => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(
      side === "right"
        ? { x: r.left + r.width + 10, y: r.top + r.height / 2 }
        : { x: r.left + r.width / 2, y: r.top - 8 },
    );
  };

  return (
    <span
      ref={ref}
      style={{ display: "inline-flex", position: "relative" }}
      onMouseEnter={show}
      onMouseLeave={() => setPos(null)}
    >
      {children}
      {pos && (
        <span
          className="ly-tooltip"
          style={{
            left: pos.x,
            top: pos.y,
            transform: side === "right" ? "translateY(-50%)" : "translate(-50%, -100%)",
          }}
        >
          {content}
        </span>
      )}
    </span>
  );
}
