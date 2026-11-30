import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Search3Regular, CloseCircleRegular, Music2Regular, User2Regular, AlbumRegular, PlaylistRegular, DownloadRegular } from "@mingcute/react/core-regular";
import { useNavStore } from "../../../shared/nav/store";
import { useLibraryStore } from "../../library/store/libraryStore";
import { usePlaylistStore } from "../../playlist/store/playlistStore";
import { usePlayerStore } from "../../player/store/playerStore";
import { useToast } from "../../../shared/ui/toast";
import { distinctArtists } from "../../artist/lib/artists";
import { groupAlbums, type AlbumGroup } from "../../album/lib/albumGroup";
import { ArtistPage } from "../../artist/ui/ArtistPage";
import { AlbumPage } from "../../album/ui/AlbumPage";
import type { Track } from "../../../shared/types/track";

type Tab = "Semua" | "Lagu" | "Artis" | "Album" | "Playlist";
const TABS: Tab[] = ["Semua", "Lagu", "Artis", "Album", "Playlist"];

interface StreamCandidate {
  id: string;
  title: string;
  artists: string;
  duration_ms: number;
  cover_url: string;
}

const fmtDur = (ms: number) => {
  const s = Math.floor(ms / 1000);
  if (!s) return "";
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/** Sticky header row — brand + premium glass search overlay with category tabs. */
export function Header() {
  const { searchOpen, setSearchOpen } = useNavStore();
  return (
    <div
      style={{
        height: "var(--header-h)",
        display: "flex",
        alignItems: "center",
        padding: "0 20px",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span
          style={{ display: "inline-flex", width: 26, height: 26, borderRadius: 7, background: "var(--brand-gradient)", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12, color: "#000", boxShadow: "0 4px 12px rgba(139, 92, 246, 0.35)" }}
        >
          L
        </span>
        <span className="ly-text-gradient" style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em" }}>Lyra</span>
      </div>
      <button className="ly-btn-ghost" onClick={() => setSearchOpen(!searchOpen)}>
        <span style={{ opacity: 0.6 }}>Cari</span>
        <Search3Regular size={14} />
      </button>
      {searchOpen ? <SearchOverlay /> : null}
    </div>
  );
}

function SearchOverlay() {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("Semua");
  const [mode, setMode] = useState<"Lokal" | "Online">("Online");
  const [online, setOnline] = useState<StreamCandidate[]>([]);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineErr, setOnlineErr] = useState("");
  const debounce = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (mode !== "Online" || !q.trim()) {
      setOnline([]);
      return;
    }
    window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(async () => {
      setOnlineBusy(true);
      setOnlineErr("");
      try {
        const r = await invoke<StreamCandidate[]>("stream_search", { query: q.trim() });
        setOnline(r);
      } catch (e) {
        setOnlineErr(String(e));
        setOnline([]);
      } finally {
        setOnlineBusy(false);
      }
    }, 350);
    return () => window.clearTimeout(debounce.current);
  }, [q, mode]);

  const buildTrack = (c: StreamCandidate, url: string): Track => ({
    id: c.id,
    title: c.title,
    artists: c.artists,
    durationMs: c.duration_ms,
    coverUrl: c.cover_url || undefined,
    url,
  });

  const playStream = async (c: StreamCandidate) => {
    try {
      const url = await invoke<string>("stream_resolve_url", { videoId: c.id });
      playTrack(buildTrack(c, url), [buildTrack(c, url)]);
      setSearchOpen(false);
    } catch (e) {
      toast(String(e));
    }
  };

  const saveStream = async (c: StreamCandidate) => {
    try {
      const url = await invoke<string>("stream_cached", { videoId: c.id });
      toast(`Tersimpan: ${c.title}`);
      // Masuk ke antrean offline/cache terpisah — detail di tahap berikut.
      void url;
    } catch (e) {
      toast(String(e));
    }
  };
  const sidebarExpanded = useNavStore((s) => s.sidebarExpanded);
  const [openArtist, setOpenArtist] = useState<string | null>(null);
  const [openAlbum, setOpenAlbum] = useState<AlbumGroup | null>(null);
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = usePlaylistStore((s) => s.playlists);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const setSearchOpen = useNavStore((s) => s.setSearchOpen);
  const setView = useNavStore((s) => s.setView);
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const s = q.trim().toLowerCase();

  const trackResults = useMemo(() => {
    if (!s) return [];
    return tracks.filter((t) => t.title.toLowerCase().includes(s) || t.artists.toLowerCase().includes(s));
  }, [s, tracks]);

  const artistResults = useMemo(() => {
    if (!s) return [];
    return distinctArtists(tracks).filter((a) => a.toLowerCase().includes(s));
  }, [s, tracks]);

  const albumResults = useMemo(() => {
    if (!s) return [];
    return groupAlbums(tracks).filter(
      (g) => g.title.toLowerCase().includes(s) || g.artists.toLowerCase().includes(s),
    );
  }, [s, tracks]);

  const playlistResults = useMemo(() => {
    if (!s) return [];
    return playlists.filter((p) => p.name.toLowerCase().includes(s));
  }, [s, playlists]);

  const empty = !trackResults.length && !artistResults.length && !albumResults.length && !playlistResults.length;

  const renderTrack = (t: Track) => (
    <button
      key={t.id}
      style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 16px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", color: "var(--text-primary)" }}
      onClick={() => { playTrack(t, [t]); setSearchOpen(false); }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-hover)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <Music2Regular size={16} style={{ opacity: 0.5 }} />
      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        <strong>{t.title}</strong> <span style={{ color: "var(--text-tertiary)", fontWeight: 400 }}>— {t.artists}</span>
      </span>
    </button>
  );

  const renderArtist = (a: string) => (
    <button
      key={a}
      style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 16px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", color: "var(--text-primary)" }}
      onClick={() => setOpenArtist(a)}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-hover)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <User2Regular size={16} style={{ opacity: 0.5 }} />
      <strong>{a}</strong>
    </button>
  );

  const renderAlbum = (g: AlbumGroup) => (
    <button
      key={g.key}
      style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 16px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", color: "var(--text-primary)" }}
      onClick={() => setOpenAlbum(g)}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-hover)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {g.coverUrl ? (
        <img src={g.coverUrl} alt="" style={{ width: 20, height: 20, borderRadius: 5, objectFit: "cover" }} />
      ) : (
        <AlbumRegular size={16} style={{ opacity: 0.5 }} />
      )}
      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        <strong>{g.title}</strong> <span style={{ color: "var(--text-tertiary)", fontWeight: 400 }}>— {g.artists}</span>
      </span>
    </button>
  );

  const renderPlaylist = (p: { id: string; name: string }) => {
    const playlistTracks = tracks.filter((t) => usePlaylistStore.getState().playlists.find((pl) => pl.id === p.id)?.trackIds.includes(t.id));
    return (
      <button
        key={p.id}
        style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 16px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", color: "var(--text-primary)" }}
        onClick={() => {
          if (playlistTracks.length > 0) playTrack(playlistTracks[0], playlistTracks);
          else {
            setView("playlists");
            toast(`Playlist "${p.name}" kosong`);
          }
          setSearchOpen(false);
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-hover)")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      >
        <PlaylistRegular size={16} style={{ opacity: 0.5 }} />
        <strong>{p.name}</strong>
        <span style={{ marginLeft: "auto", fontSize: 11, color: "var(--text-tertiary)" }}>{playlistTracks.length} track</span>
      </button>
    );
  };

  const section = (label: string, items: React.ReactNode[]) =>
    items.length ? (
      <>
        <div style={{ padding: "8px 16px 2px", fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", color: "var(--text-tertiary)" }}>{label}</div>
        {items}
      </>
    ) : null;

  return (
    <div
      style={{
        position: "fixed",
        top: "calc(var(--header-h) + var(--shell-gap))",
        left: `calc(${sidebarExpanded ? "var(--sidebar-w-expanded)" : "var(--sidebar-w)"} + var(--shell-gap) + 6px)`,
        right: 12,
        zIndex: 90,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div style={{ width: "min(660px, 100%)", pointerEvents: "auto", background: "var(--bg-panel)", border: "1px solid var(--border-primary)", borderRadius: "var(--radius-xl)", overflow: "hidden", boxShadow: "0 32px 96px rgba(0,0,0,0.6)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px" }}>
          <Search3Regular size={18} style={{ opacity: 0.5 }} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, artis, album…"
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 15 }}
          />
          {q && (
            <button className="ly-icon-btn" onClick={() => setQ("")} aria-label="Bersihkan">
              <CloseCircleRegular size={18} />
            </button>
          )}
          <button className="ly-icon-btn" onClick={() => setSearchOpen(false)} aria-label="Tutup">
            <CloseCircleRegular size={18} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, padding: "0 16px 10px", borderBottom: "1px solid var(--border-primary)" }}>
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: "none",
                fontSize: 12.5,
                cursor: "pointer",
                background: tab === t ? "var(--accent-primary)" : "var(--fill-subtle)",
                color: tab === t ? "#fff" : "var(--text-secondary)",
              }}
            >
              {t}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 6, padding: "0 16px 10px" }}>
          {(["Lokal", "Online"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: "none",
                fontSize: 12.5,
                cursor: "pointer",
                background: mode === m ? "var(--accent-primary)" : "var(--fill-subtle)",
                color: mode === m ? "#fff" : "var(--text-secondary)",
              }}
            >
              {m}
            </button>
          ))}
        </div>

        <div style={{ maxHeight: 420, overflow: "auto" }}>
          {mode === "Online" ? (
            onlineBusy ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 24 }}><span className="ly-spinner" /></div>
            ) : onlineErr ? (
              <p style={{ padding: 24, textAlign: "center", color: "var(--text-danger)", fontSize: 13 }}>
                {onlineErr}
              </p>
            ) : !s ? (
              <p style={{ padding: 24, textAlign: "center", color: "var(--text-tertiary)", fontSize: 13 }}>
                Cari lagu dari YouTube — streaming langsung.
              </p>
            ) : online.length === 0 ? (
              <p style={{ padding: 24, textAlign: "center", color: "var(--text-tertiary)", fontSize: 13 }}>
                Tidak ada hasil online.
              </p>
            ) : (
              online.map((c) => (
                <div
                  key={c.id}
                  style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 16px", cursor: "pointer", color: "var(--text-primary)" }}
                  onClick={() => playStream(c)}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fill-hover)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  {c.cover_url ? (
                    <img src={c.cover_url} alt="" style={{ width: 28, height: 28, borderRadius: 6, objectFit: "cover" }} />
                  ) : (
                    <Music2Regular size={16} style={{ opacity: 0.5 }} />
                  )}
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <strong>{c.title}</strong> <span style={{ color: "var(--text-tertiary)", fontWeight: 400 }}>— {c.artists}</span>
                  </span>
                  {fmtDur(c.duration_ms) && (
                    <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>{fmtDur(c.duration_ms)}</span>
                  )}
                  <button
                    className="ly-icon-btn"
                    title="Simpan ke cache offline"
                    aria-label="Simpan ke cache"
                    style={{ width: 28, height: 28 }}
                    onClick={(e) => { e.stopPropagation(); saveStream(c); }}
                  >
                    <DownloadRegular size={16} />
                  </button>
                  <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>▶</span>
                </div>
              ))
            )
          ) : !s ? (
            <p style={{ padding: 24, textAlign: "center", color: "var(--text-tertiary)", fontSize: 13 }}>
              Ketik untuk mencari track, artis, album, atau playlist.
            </p>
          ) : empty ? (
            <p style={{ padding: 24, textAlign: "center", color: "var(--text-tertiary)", fontSize: 13 }}>
              Tidak ada hasil.
            </p>
          ) : tab === "Semua" ? (
            <>
              {section("Lagu", trackResults.map(renderTrack))}
              {section("Artis", artistResults.map(renderArtist))}
              {section("Album", albumResults.map(renderAlbum))}
              {section("Playlist", playlistResults.map(renderPlaylist))}
            </>
          ) : tab === "Lagu" ? (
            trackResults.map(renderTrack)
          ) : tab === "Artis" ? (
            artistResults.map(renderArtist)
          ) : tab === "Album" ? (
            albumResults.map(renderAlbum)
          ) : (
            playlistResults.map(renderPlaylist)
          )}
        </div>
      </div>

      {openArtist && <ArtistPage artist={openArtist} onClose={() => setOpenArtist(null)} />}
      {openAlbum && <AlbumPage group={openAlbum} onClose={() => setOpenAlbum(null)} />}
    </div>
  );
}
