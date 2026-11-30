# Lyra Android — Blueprint Portasi

**Target:** membawa Lyra (saat ini desktop Tauri 2: React/TS + Rust) ke Android dengan
paritas fitur setinggi mungkin ke **Auralys/Metrolist** (Android native: Kotlin/Compose,
ExoPlayer) dan **zyx** (React Native/Expo). Dokumen ini blueprint eksekusi — bukan kode.

---

## 1. Keputusan Arsitektur

### Opsi yang dipertimbangkan

| Opsi | Reuse frontend | Audio | Kompleksitas | Cocok dengan |
|---|---|---|---|---|
| **(a) Tauri 2 mobile** | 100% React/TS + sebagian Rust (cargo-ndk) | WebView `<audio>` | Rendah-moderat | zyx (web) |
| **(b) Kotlin/Compose native** | 0% (tulis ulang UI) | ExoPlayer (media3) native | Tinggi | Auralys/Metrolist |

### Verdict: **(a) Tauri 2 mobile untuk MVP, transisi ke native bila perlu**

Alasan:
1. **UI Lyra sudah 100% React/TS** dan teruji. Menulis ulang ke Compose = membuang
   ribuan baris yang sudah dewasa. Tauri mobile memungkinkan reuse penuh frontend.
2. **Batas teknis sebenarnya bukan UI, tapi audio.** Di Android WebView, `<audio>`/Media3
   tidak menjamin dukungan *webm/opus* (format stream bestaudio default). Solusi: force
   format **m4a/`.mp4` (AAC)** di back-end streaming (lihat §4).
3. **Perintah Rust yang spesifik desktop tidak punya analog Android**: `windows-sys`
   (sleep-blocker), `global-shortcut` (media keys), NSIS. Ini harus di-guard `cfg(target_os)`
   atau dipindah ke sisi native.
4. Tauri 2 punya pipeline `tauri build --target android` + `tauri android init` — jalur
   paling cepat menuju APK yang jalan, sebelum investasi besar ke native.

**Arah jangka panjang:** kalau audio WebView terbukti bermasalah (kodek, latensi,
background), port **engine pemutar** ke ExoPlayer via plugin Tauri kustom — UI tetap React.
Ini jalur hybrid (React + ExoPlayer native) yang paling mendekati Auralys tanpa buang UI.

---

## 2. Pembagian Shared vs Platform-Specific

### Bisa dibawa apa adanya (shared, `src/`)
- Semua halaman & komponen UI (Home, Library, Search, Playlists, Saved, Stats, Offline, Listen, Settings).
- Zustand stores: `nav`, `theme`, `player` (state), `library`, `playlist`, `stats`, `scrobble`, `lyrics`, `translate`, `offline`, `import`.
- Logika murni: `artists.ts`, `albumGroup.ts`, `lrc.ts`, `ttml.ts`, `eqPresets.ts`, `matching.ts`, `storage` (IndexedDB cache).
- Desain token `globals.css` + `data-theme` (dark/light/liquid/horizon).

### Harus ditulis ulang / disesuaikan (platform-specific)
| Fungsi desktop | Kenapa tidak jalan di Android | Pengganti Android |
|---|---|---|
| `playerEngine.ts` pakai `HTMLAudioElement` | WebView audio tidak reliable utk background/codec | Plugin ExoPlayer native (media3) — API sama `play/pause/seek/volume` |
| `lyra-local://` custom scheme (Tauri protocol) | Scheme Tauri beda di mobile | Pakai `content://` / file path via SAF |
| `import_local_tracks` (dialog file + fs) | Tak ada path absolut ala desktop | Storage Access Framework (SAF) / MediaStore scan |
| `stream_*` (yt-dlp child process) | Tak ada `python`/binary desktop di Android | Binary `yt-dlp` Android native (lihat §4) |
| `global-shortcut`, `windows-sys` sleep-blocker | Windows-only | MediaSession + foreground service (Android) |
| `set_playback_active` (SetThreadExecutionState) | Windows-only | Wakelock/foreground service |
| `listen-together` UDP | UDP terbuka bisa diblokir Android | Retrofit WebSocket / Firebase |
| Installer NSIS | Windows-only | APK/AAB + Gradle signing |

---

## 3. Peta Paritas Fitur (Auralys → Android)

| Modul Auralys | Di Lyra desktop | Pendekatan Android | Effort |
|---|---|---|---|
| YouTube streaming (InnerTube) | ✅ via yt-dlp | Binary yt-dlp Android / Rust InnerTube | Tinggi |
| Download/cache | ✅ (stream_cached) | SAF + caching ke file app-private | Sedang |
| Lyrics + translation | ✅ | sama (frontend) | Rendah |
| Stats/Recap/EQ | ✅ | sama (frontend) + audio native | Rendah-Sedang |
| Listen Together | ✅ (UDP) | ganti WebSocket | Sedang |
| Sleep timer | ✅ | sama + Doze handling | Rendah |
| Offline mode (IDB cache) | ✅ | sama (WebView IDB) | Rendah |
| Recognition (Shazam) | ✗ | butuh modul native baru | Tinggi |
| Widget/Lockscreen/Dynamic Island | ✗ (desktop tak relevan) | butuh native baru | Tinggi |
| Cast/Android Auto | ✗ | butuh native baru | Tinggi |

---

## 4. Streaming di Android (bagian paling kritis)

Problem: desktop shell-out ke `yt-dlp.exe` via `std::process::Command`. Android tidak punya
`python`, dan menjalankan binary native dari app butuh **Native Library (JNI/exec)**.

### Pilihan (urutan rekomendasi)
1. **Bundle `yt-dlp` Android binary** (mis. proyek `yt-dlp-android`, atau build static
   binary via NDK). Panggil lewat `ProcessBuilder` / exec dari app. Sama persis mekanisme
   desktop, hanya binary-nya ganti platform.
2. **Tulis Rust InnerTube client** (cipher/`s` + PoToken) di-per-satukan ke lib `lyra`
   yang di-compile ke `.so` via cargo-ndk. Ini lebih stabil & kecil, tapi paling rapuh thd
   perubahan YouTube (sama seperti innertubex Auralys).
3. Hybrid: mulai dengan (1), transisi ke (2) bila binary dirasa terlalu besar (~23MB).

### API sketch (Rust, di-compile via cargo-ndk)
```rust
// sama signature dengan desktop — buat trait agar swap backend mudah
pub trait StreamBackend {
    fn search(&self, q: &str) -> Result<Vec<StreamTrack>, String>;
    fn resolve(&self, video_id: &str) -> Result<String, String>; // URL audio
    fn cached(&self, video_id: &str) -> Result<String, String>;   // simpan lokal
}
```

### Aturan wajib audio
- **Force `bestaudio[ext=m4a]`** (AAC) agar main di WebView/ExoPlayer. Hindari `webm/opus`
  default — codec Android tidak konsisten.
- URL stream punya TTL (`expire` di query). Jangan cache URL > beberapa menit; resolve ulang
  saat mau putar.
- Pertimbangkan **progressive download** untuk cache (bukan DASH fragments).

---

## 5. Pipeline Build

### Prasyarat
- Android Studio / SDK + NDK (rilis terbaru).
- `cargo-ndk` (`cargo install cargo-ndk`), `target` Android `aarch64-linux-android`, `armv7-linux-androideabi`, `x86_64-linux-android`.
- Rust `cross`/NDK toolchain.

### Inisialisasi (Tauri 2)
```bash
cd lyra
pnpm tauri android init        # buat direktori /gen/android + gradle
pnpm tauri dev --android       # build + jalankan di emulator/device
pnpm tauri build --android     # hasil: .apk / .aab
```

### Signing & distribusi
- Sign keystore release (JKS) → `build.gradle` signingConfigs.
- Output `aab` utk Play Store; `apk` utk sideload.
- CI: GitHub Actions dengan aksi `tauri-action` (multi-OS) atau workflow khusus Android (SDK/NDK setup + `cargo-ndk` + `tauri build --android`).

---

## 6. Rencana Bertahap (milestone terverifikasi)

### Fase 0 — Bootstrap (≤1 hari)
- `tauri android init` + build kosong jalan di emulator.
- Gate: APK terinstall & membuka window Lyra.

### Fase 1 — Hello-stream (inti, ≤2–3 hari)
- Guard `cfg(target_os)` utk daftar Rust Windows-only.
- Bundle yt-dlp Android binary; implementasi `stream_search` + `stream_resolve_url`.
- Paksa `m4a`; putar 1 lagu hasil pencarian.
- Gate: cari & putar 1 lagu streaming di device.

### Fase 2 — Player & cache (≤3–5 hari)
- Plugin ExoPlayer native (atau WebView audio jika cukup) — integrasikan ke `playerStore`.
- `stream_cached` di Android (SAF/file app-private); offline play.
- Gate: stream + simpan + putar offline.

### Fase 3 — Paritas UI non-native (≤1–2 minggu)
- Import lokal via SAF, library scan, lyrics/translation, stats/EQ (frontend sdh ada).
- Gate: fitur desktop inti berfungsi di Android.

### Fase 4 — Android-native & eksternal (≥2–4 minggu)
- MediaSession/lockscreen, foreground service, widget, Cast/Android Auto, recognition.
- Gate: paritas Auralys penuh.

---

## 7. Risiko & Catatan Hukum

- **ToS & hak cipta**: lisensi open-source (MIT) pada kode ≠ hak terhadap katalog. Streaming
  tidak (InnerTube/yt-dlp) **melanggar ToS YouTube** dan rawan diblokir; jangan tawarkan
  sebagai fitur "resmi" tanpa disclaimer.
- **Youtube anti-bot**: cipher `s` & PoToken berubah cepat; butuh pemeliharaan berkala.
- **Play Protect**: app yang menjalankan binary/exec eksternal bisa kena scanning; pastikan
  APK non-sideload via AAB signed.
- **Fragmentasi device**: gunakan minSdk 26 (seperti Auralys) & batasi codec ke AAC.
- **WebView audio**: diuji dulu di device nyata sebelum komit ke jalur WebView.

---

## Ringkasan

1. **Jalur tercepat & paling mirip zyx**: Tauri 2 mobile + reuse UI React + audio WebView.
2. **Jalur paritas Auralys penuh**: hybrid React + plugin ExoPlayer native; streaming via
   binary yt-dlp Android (m4a) → caches via SAF.
3. **Risiko terbesar bukan UI, tapi audio & legal** — mulai dari Fase 1 (satu lagu streaming)
   untuk membuktikan fondasi sebelum memperluas.
