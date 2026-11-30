<p align="center">
  <img src="lyra-apk-new.png" width="96" alt="Lyra logo" />
  <h1 align="center">Lyra</h1>
  <p align="center">
    Offline-first music player — ringan, cepat, satu app untuk desktop & Android.
  </p>
  <p align="center">
    <b>Tauri 2 (Rust)</b> · <b>React 19</b> · <b>TypeScript</b> · <b>Vite</b>
  </p>
</p>

**Lyra** adalah aplikasi pemutar musik offline-first yang didukung **Tauri 2** dengan backend Rust dan frontend React. Ia membaca dan memutar file audio lokal, mendukung impor playlist (CSV/M3U/JSON/tautan Spotify/YouTube), sinkronisasi lirik, mode offline, radio "sejenis artis", equalizer, dan streaming YouTube — semua tanpa akun, tanpa iklan, tanpa telemetri.

> **Catatan lisensi:** tidak ada kode dari [Liner](https://github.com/tryliner/desktop) yang disalin. Arsitektur & pola diadopsi dari analisis REA terhadap aplikasi tersebut.

---

## ✨ Fitur

- 🎵 **Pemutar offline-first** — putar file audio lokal via `HTMLAudioElement` + scheme `lyra-local://` (stream offline).
- 🗂 **Impor fleksibel** — CSV (Spotify/Apple), M3U, JSON, dan impor via tautan (Spotify / YouTube Music) dengan pencocokan otomatis ke pustaka lokal.
- 📄 **Lirik sinkron** — tersimpan lokal, bisa di-edit manual per lagu.
- 📴 **Mode offline** — antrean unduhan, cache audio di IndexedDB, badge OFFLINE.
- 📻 **Radio "sejenis artis"** — putar semua lagu artis yang sama dari pustaka.
- 🎚 **Equalizer 5-band** — Web Audio API filter peaking.
- 💎 **Tema Liquid Glass** — gelap / terang / liquid, dengan kaca blur & gradien brand.
- 🧭 **Navigasi lengkap** — Pustaka, Beranda, Playlist, Tersimpan, Terbaru, Offline, Statistik, Dengarkan.
- ⌨️ **Shortcut + media keys** — Space play/pause, ←/→ prev/next, ↑/↓ volume, dll; tombol media global di desktop.
- 🧰 **Kontekstual** — klik kanan pada lagu: play, tambah playlist, sukai, hapus.

---

## 🛠 Stack

| Lapisan | Teknologi |
|---|---|
| Backend | Rust, Tauri 2, plugin `fs` + `dialog`, `lofty` (tag audio), `rustypipe` (streaming YouTube) |
| Frontend | React 19, TypeScript, Vite, Zustand, CSS custom props |
| Playback | `HTMLAudioElement` + scheme `lyra-local://` |
| Storage | 2-tier: IndexedDB (media evictable) + app-data files (milik user) |
| Mobile | WebView Android (system), build via Gradle + NDK |

---

## 📁 Struktur

```
src/
  shared/        # types, storage (IDB audio cache), hooks, ui (toast, context menu)
  features/
    player/      # store + engine (HTMLAudioElement, command pattern), MiniPlayer/FullscreenPlayer
    library/     # impor lokal & streaming, daftar, play
    navigation/  # shell AppFrame (sidebar + main + mini-player + bottom-nav mobile)
    import/      # impor file/tautan + review modal
    artist/ album/ playlists/ saved/ offline/ stats/ listen/  # halaman
  App.tsx        # boot engine + shell
src-tauri/src/lib.rs   # Rust: pustaka lokal, scheme lyra-local://, perintah streaming
```

---

## 🚀 Menjalankan (development)

Persyaratan: Node.js ≥ 20, pnpm, [Rust](https://rustup.rs), dan [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
pnpm install          # deps frontend
pnpm tauri dev        # jalankan app (dev, hot-reload)
```

Gate verifikasi cepat:

```sh
pnpm check            # tsc (typecheck)
pnpm build            # tsc -b && vite build
cd src-tauri && cargo build   # verifikasi backend Rust
```

---

## 🖥 Membangun installer desktop (Windows NSIS)

```sh
pnpm tauri build
```

Hasil: `src-tauri/target/release/bundle/nsis/Lyra_0.1.0_x64-setup.exe` dan `target/release/lyra.exe`.

---

## 🤖 Membangun APK Android

APK release sudah **ditandatangani** otomatis (keystore `src-tauri/lyra-release.jks`, alias `lyra`).

1. Siapkan environment NDK/clang:

   ```sh
   source scripts/android-build-env.sh        # set JAVA_HOME/ANDROID_HOME/NDK
   ```

2. Cross-compile lib Rust ke arm64:

   ```sh
   cd src-tauri
   cargo build --target aarch64-linux-android --lib --release
   ```

3. Salin `.so` → `jniLibs` & bangun APK:

   ```sh
   cp target/aarch64-linux-android/release/liblyra_lib.so \
      gen/android/app/src/main/jniLibs/arm64-v8a/
   cd gen/android && ./gradlew :app:assembleArm64Release
   ```

   Output: `gen/android/app/build/outputs/apk/arm64/release/app-arm64-release.apk`.

> **Catatan build:** tugas `rustBuild*` Gradle dinonaktifkan (`enabled = false`) karena memerlukan `tauri android build` (server options + symlink). Jadi `.so` dikopi manual ke `jniLibs` — lihat `gen/android/app/build.gradle.kts` baris bawah.

---

## ⬇️ Unduh

Binari resmi dirilis di halaman **Releases**:

- 🪟 Windows: `Lyra_0.1.0_x64-setup.exe` (installer NSIS, x64)
- 📟 Android: `Lyra_0.1.0-arm64.apk` (arm64-v8a, signed)
- 🗜 Windows portable: `lyra.exe` (release, jalankan langsung)

---

## 📜 Lisensi

Proyek ini bersifat privat / non-komersial. Kode Liner **tidak disalin**; hanya pola arsitektur yang diadopsi. Lihat `LICENSE.txt` untuk detail.
