import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useNavStore } from "../../../shared/nav/store";
import { Sidebar } from "./Sidebar";
import { BottomNav } from "./BottomNav";
import { Header } from "./Header";
import { MiniPlayer } from "../../player/ui/MiniPlayer";
import { FullscreenPlayer } from "../../player/ui/FullscreenPlayer";
import { AmbientOverlay } from "../../player/ui/AmbientOverlay";
import { usePlayerStore } from "../../player/store/playerStore";
import { QueueDrawer } from "../../playlist/ui/QueueDrawer";
import { Toaster } from "../../../shared/ui/toast";
import { useMediaQuery } from "../../../shared/hooks/useMediaQuery";

/** Global shell — sidebar rail + header + main scroll + embedded mini player
    + right queue drawer + fullscreen overlay. All panels use liquid glass.
    Scroll position is preserved per view (keep-alive scroll restore). */
export function AppFrame({ children }: { children: ReactNode }) {
  const { fullscreen, ambient, queueOpen, view, sidebarExpanded, closeAmbient } = useNavStore();
  const { currentTrack, toggle, seek, positionMs, durationMs, status } = usePlayerStore();
  const mainRef = useRef<HTMLElement>(null);
  const scrollByView = useRef<Record<string, number>>({});
  const isMobile = useMediaQuery("(max-width: 720px)");

  // Restore scroll position when switching views.
  useLayoutEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.scrollTop = scrollByView.current[view] ?? 0;
  }, [view]);

  // Save scroll position before leaving a view.
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => {
      scrollByView.current[view] = el.scrollTop;
    };
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [view]);

  if (ambient && currentTrack) {
    return (
      <AmbientOverlay
        coverUrl={currentTrack.coverUrl}
        title={currentTrack.title}
        artists={currentTrack.artists || ""}
        playing={status === "playing"}
        onToggle={toggle}
        onSeek={seek}
        positionMs={positionMs}
        durationMs={durationMs}
        onClose={closeAmbient}
      />
    );
  }

  if (fullscreen) {
    return (
      <>
        <FullscreenPlayer />
        {children}
      </>
    );
  }

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-canvas)",
        color: "var(--text-primary)",
        padding: "var(--shell-gap)",
        gap: "var(--shell-gap)",
      }}
    >
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          gap: "var(--shell-gap)",
          overflow: "hidden",
        }}
      >
        {!isMobile && (
          <div style={{ width: sidebarExpanded ? "var(--sidebar-w-expanded)" : "var(--sidebar-w)", flexShrink: 0, transition: "width 220ms ease" }}>
            <Sidebar />
          </div>
        )}

        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: "var(--shell-gap)",
            position: "relative",
          }}
        >
          <Header />
          <main ref={mainRef} className="ly-shell-panel ly-glass" style={{ flex: 1, minHeight: 0, overflowY: "auto", position: "relative" }}>
            {children}
          </main>

          <MiniPlayer />

          {queueOpen && <QueueDrawer />}

          {isMobile && <BottomNav />}
        </div>
      </div>
      <Toaster />
    </div>
  );
}

export default AppFrame;
