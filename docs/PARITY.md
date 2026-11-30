# Lyra ↔ Liner — Fitur Paritas

Sumber fitur: autopsi REA + 3 subagent terhadap `tryliner/desktop`. Target: **semua fitur Liner ada di Lyra**, tapi jalannya offline (tanpa server Liner / YouTube / SoundCloud).

Legenda: ✅ ada · 🔶 sebagian · ⬜ belum

## Playback
| Fitur Liner | Lyra | Status |
|---|---|---|
| Play track (HTMLAudioElement via scheme) | `playerEngine` + scheme `lyra-local://` | ✅ |
| Queue + next/prev + shuffle/repeat | `playerStore` slices | ✅ |
| Queue: hapus item / bersihkan / simpan jadi playlist | `QueueDrawer` + `playerStore.removeFromQueue/clearQueue` | ✅ |
| Seek (scrub) | `audio.currentTime` | ✅ |
| Speed / pitch | `playbackRate` | ✅ |
| Volume + mute | `audio.volume` | ✅ |
| Resume position per track | persist `{trackId, positionMs}` ke localStorage (`lyra_player`) | ✅ |
| Auto-play next | `handleEnded` → `step(1)` | ✅ |

## Lyrics
| Fitur | Lyra | Status |
|---|---|---|
| Synced lyrics (timestamped) | store lokal + parse LRC | ✅ |
| Fullscreen lyrics mode | overlay route | ✅ |
| Edit/simpan lyrics manual | user-editable store (`lyra_lyrics`) | ✅ |
| Karaoke highlight | render highlight by timestamp | ✅ |

## Library / Katalog
| Fitur | Lyra | Status |
|---|---|---|
| Impor file audio lokal | `import_local_tracks` (sha1 dedupe) | ✅ |
| Metadata tags (title/artist/album/cover) | `lofty` | ✅ |
| Index/search lokal | search overlay (filter tracks/artis/album/playlist) | 🔶 |
| Playlist buat simpan | local playlist store | ✅ |
| Saved tracks (simpan track) | `liked` array persist localStorage | ✅ |
| Artist/album/cover page | ArtistPage + AlbumPage (modal) | ✅ |
| Radio/rekomendasi | "sejenis dari koleksi" (same artist, gabung ke antrean) | ✅ |

## UI / Shell
| Fitur | Lyra | Status |
|---|---|---|
| Shell AppFrame (sidebar+header+mini player+drawer) | `AppFrame` | ✅ |
| Keep-alive routing + scroll restore | `AppFrame` (per-view scroll map) | ✅ |
| Fullscreen player overlay | z-layer overlay | ✅ |
| Visual reaktif (WebGL) | AmbientVisualizer (fbm smoke) | ✅ |
| i18n | id + en (flat-dict translator) | 🔶 |
| Tema terang/gelap/liquid | CSS vars (3 mode) | ✅ |
| Mini-player embedded | embedded bar 64px | ✅ |
| Media shortcuts global (Windows) | global-shortcut plugin (media keys) | ✅ |
| Thumbar/taskbar controls | ⬜ | ⬜ |
| Sleep-blocker saat playing | `SetThreadExecutionState` (Rust) | ✅ |
| Pemberitahuan (toasts/modals) | `useToast` + Modal | ✅ |

## Offline (diferensiasi Lyra)
| Fitur | Lyra | Status |
|---|---|---|
| 100% operasional tanpa internet | semua lokal | ✅ |
| Pre-cache / download-for-offline queue | `OfflinePage` + `useOfflineStore` (IDB cache) | ✅ |
| Transkoder native unsupported container | ⬜ | ⬜ |
| Cover permanen | tersimpan di app-data saat impor | ✅ |
| Offline mode gate | `useOfflineStore` toggle (`lyra_offline`) | ✅ |

## Tidak dibawa (bergantung server/platform tak tersedia)
- Login/Liner cloud, likes tersinkron, telemetry, Discord RPC, updater, YouTube/SoundCloud streaming, potoken/n-solver/BotGuard, compositor Hyprland/sway (Wayland Linux).

## Share-link import (Lyra unik)
- Impor playlist dari URL Spotify / YouTube Music langsung (`resolve_playlist_url` di Rust) — parse RSS / `__NEXT_DATA__`, cocokkan ke library lokal.
