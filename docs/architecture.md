# Lyra — Architecture (from Liner autopsy)

Sumber: REA analysis + subagent dissection of `tryliner/desktop` (clone di `C:/Users/aflin/AppData/Local/Temp/liner-src`).

## Prinsip inti
1. **Renderer = untrusted.** Semua IPC divalidasi di boundary (sender check, regex, batas ukuran).
2. **Storage 2-tier** (pola Liner verbatim):
   - `IndexedDB` — media/cover evictable (bisa dibersihkan).
   - `app-data` files — data user-owned & irreplaceable (local-tracks, saved-tracks), tulis atomik (tmp+rename), content-addressed (sha1).
3. **Scheme media kustom** (`lyra-local://`) dengan dukungan Range/206 → `<audio>`/`<video>` full offline.
4. **Katalog = interface** 2 impl (online ↔ lokal). Lyra hanya menyalakan impl lokal.
5. **Offline mode = feature-gate** (bukan fork) — satu codebase, degradasi halus.
6. **Secret hanya di main process** (safeStorage), tidak pernah ke renderer.

## Modul Rust (lib.rs)
| Modul | Fungsi |
|---|---|
| `LocalLibrary` | impor (sha1 dedupe) + tags `lofty` + index JSON atomik |
| `lyra-local://` scheme | serve audio/cover dari app-data |
| Commands | `import_local_tracks`, `list_local_tracks`, `remove_local_track` |

## Modul Renderer
| Modul | Fungsi |
|---|---|
| `playerStore` | zustand, slice (Track/Status/Time), command pattern |
| `playerEngine` | pemilik `<HTMLAudioElement>`, inject ke store |
| `LibraryPage` | impor via dialog + list + play |
| `AppFrame` | shell global (sidebar/main/mini-player) |

## Gap offline yang harus diisi (dari autopsi)
1. Katalog lokal + search index
2. Lyrics offline store
3. Transkoder native (unsupported container)
4. Download-for-offline queue
5. Playlist/likes lokal
6. Persistensi cover permanen

Lihat juga: `src-tauri/src/lib.rs`, `src/shared/storage/audioCache.ts`.
