//! Lyra core — Rust backend (Tauri 2).
//!
//! Offline-first storage model (mirrors Liner's two-tier split):
//! - user-owned, irreplaceable data lives under app-data (local-tracks, saved-tracks)
//! - evictable media/cache lives in the renderer's IndexedDB (see shared/storage)

use lofty::prelude::*;
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};
use std::{
    fs,
    io::{self, Read},
    path::{Path, PathBuf},
};
use tauri::{Emitter, Manager};
#[cfg(windows)]
use tauri_plugin_global_shortcut::{Code, Shortcut, ShortcutState};

const LIBRARY_FILE: &str = "library.json";
const TRACKS_DIR: &str = "local-tracks/audio";
const COVERS_DIR: &str = "local-tracks/covers";

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Track {
    pub id: String, // sha1(20 hex) of the audio file
    pub title: String,
    pub artists: Vec<String>,
    pub album: Option<String>,
    pub duration_ms: u64,
    pub cover: Option<String>, // relative path under covers dir
    pub path: String,          // absolute path of copied audio
    pub ext: String,
    pub added_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrackEntry {
    pub id: String,
    pub title: String,
    pub artists: String, // flattened, display-joined (like Liner client)
    pub duration_ms: u64,
    pub cover_url: Option<String>,
    pub url: String, // local scheme URL for <audio>
}

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------

pub struct LocalLibrary {
    root: PathBuf,
}

impl LocalLibrary {
    pub fn new(app_data: &Path) -> io::Result<Self> {
        let root = app_data.join("lyra");
        for sub in [
            "local-tracks/audio",
            "local-tracks/covers",
            "saved-tracks/audio",
            "saved-tracks/covers",
            "saved-tracks/lyrics",
        ] {
            fs::create_dir_all(root.join(sub))?;
        }
        Ok(Self { root })
    }

    fn audio_dir(&self) -> PathBuf {
        self.root.join(TRACKS_DIR)
    }
    fn covers_dir(&self) -> PathBuf {
        self.root.join(COVERS_DIR)
    }
    fn index_path(&self) -> PathBuf {
        self.root.join(LIBRARY_FILE)
    }

    fn read_index(&self) -> Vec<Track> {
        match fs::read(self.index_path()) {
            Ok(bytes) => serde_json::from_slice(&bytes).unwrap_or_default(),
            Err(_) => Vec::new(),
        }
    }

    // Atomic write: tmp + rename (crash-safe).
    fn write_index(&self, tracks: &[Track]) -> io::Result<()> {
        let tmp = self.index_path().with_extension("json.tmp");
        let bytes = serde_json::to_vec(tracks).map_err(|e| {
            io::Error::new(io::ErrorKind::Other, format!("serialize: {e}"))
        })?;
        fs::write(&tmp, bytes)?;
        fs::rename(&tmp, self.index_path())?;
        Ok(())
    }

    fn hash_file(path: &Path) -> io::Result<String> {
        let mut hasher = Sha1::new();
        let mut f = fs::File::open(path)?;
        let mut buf = [0u8; 64 * 1024];
        loop {
            let n = f.read(&mut buf)?;
            if n == 0 {
                break;
            }
            hasher.update(&buf[..n]);
        }
        let digest = hasher.finalize();
        Ok(digest.iter().take(10).map(|b| format!("{b:02x}")).collect())
    }

    /// Import one audio file: hash-dedupe, copy, extract tags via lofty.
    pub fn import(&self, src: &Path) -> io::Result<Track> {
        let id = Self::hash_file(src)?;
        let ext = src
            .extension()
            .map(|e| e.to_string_lossy().to_lowercase())
            .unwrap_or_else(|| "mp3".into());
        let dest = self.audio_dir().join(format!("{id}.{ext}"));

        if !dest.exists() {
            fs::copy(src, &dest)?;
        }

        let (title, artists, album, duration_ms, cover) = read_tags(src, &self.covers_dir(), &id);

        let track = Track {
            id,
            title,
            artists,
            album,
            duration_ms,
            cover,
            path: dest.to_string_lossy().into_owned(),
            ext,
            added_at: now_ms(),
        };
        Ok(track)
    }

    pub fn import_many(&self, paths: Vec<String>) -> io::Result<Vec<Track>> {
        let mut tracks = self.read_index();
        let mut existing: std::collections::HashSet<String> =
            tracks.iter().map(|t| t.id.clone()).collect();
        for p in paths {
            let path = PathBuf::from(&p);
            if !path.exists() {
                continue;
            }
            // Skip files that fail (unreadable/unsupported) instead of aborting
            // the whole batch — a single bad file must not lose the rest.
            let Ok(track) = self.import(&path) else {
                continue;
            };
            if existing.insert(track.id.clone()) {
                tracks.push(track);
            }
        }
        self.write_index(&tracks)?;
        Ok(tracks)
    }

    pub fn list(&self) -> Vec<TrackEntry> {
        self.read_index()
            .into_iter()
            .map(|t| TrackEntry {
                url: format!("lyra-local://audio/{}", t.id),
                cover_url: t.cover.map(|c| format!("lyra-local://cover/{c}")),
                artists: t.artists.join(", "),
                id: t.id,
                title: t.title,
                duration_ms: t.duration_ms,
            })
            .collect()
    }

    pub fn remove(&self, id: &str) -> io::Result<usize> {
        let mut tracks = self.read_index();
        let before = tracks.len();
        tracks.retain(|t| t.id != id);
        if tracks.len() == before {
            return Ok(0);
        }
        self.write_index(&tracks)?;
        Ok(before - tracks.len())
    }

    /// Patch a track's stored title/artists and persist atomically. Returns the
    /// number of changed fields.
    pub fn update_meta(
        &self,
        id: &str,
        title: Option<String>,
        artists: Option<Vec<String>>,
    ) -> io::Result<usize> {
        let mut tracks = self.read_index();
        let mut changed = 0;
        if let Some(t) = tracks.iter_mut().find(|t| t.id == id) {
            if let Some(title) = title {
                if t.title != title {
                    t.title = title;
                    changed += 1;
                }
            }
            if let Some(artists) = artists {
                if t.artists != artists {
                    t.artists = artists;
                    changed += 1;
                }
            }
        }
        if changed > 0 {
            self.write_index(&tracks)?;
        }
        Ok(changed)
    }
}

// ---------------------------------------------------------------------------
// Tag reading (lofty) — fully offline
// ---------------------------------------------------------------------------

fn read_tags(
    path: &Path,
    covers_dir: &Path,
    track_id: &str,
) -> (String, Vec<String>, Option<String>, u64, Option<String>) {
    let default = (
        path.file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| "Unknown".into()),
        Vec::new(),
        None,
        0u64,
        None,
    );
    let Ok(tagged) = lofty::read_from_path(path) else {
        return default;
    };
    let tag = tagged.tag(lofty::tag::TagType::Id3v2);
    let title = tag
        .and_then(|t| t.title().map(|s| s.to_string()))
        .unwrap_or_else(|| default.0.clone());
    let artists: Vec<String> = tag
        .and_then(|t| t.artist().map(|s| s.to_string()))
        .map(|a| vec![a])
        .unwrap_or_default();
    let album = tag.and_then(|t| t.album().map(|s| s.to_string()));

    let cover = tag.and_then(|t| t.pictures().first().cloned()).and_then(|pic| {
        let ext = match pic.mime_type().map(|m| m.as_str()) {
            Some("image/jpeg") => "jpg",
            Some("image/png") => "png",
            _ => "img",
        };
        let fname = format!("{track_id}.{ext}");
        let dest = covers_dir.join(&fname);
        let _ = fs::write(&dest, &pic.data());
        Some(fname)
    });

    let dur = (tagged.properties().duration().as_secs_f64() as u64) * 1000;
    (title, artists, album, dur, cover)
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

#[tauri::command]
fn import_local_tracks(app: tauri::AppHandle, paths: Vec<String>) -> Result<Vec<TrackEntry>, String> {
    let lib = library(&app)?;
    lib.import_many(paths)
        .map_err(|e| e.to_string())
        .map(|_| lib.list())
}

#[tauri::command]
fn list_local_tracks(app: tauri::AppHandle) -> Result<Vec<TrackEntry>, String> {
    library(&app).map(|lib| lib.list())
}

#[tauri::command]
fn remove_local_track(app: tauri::AppHandle, id: String) -> Result<usize, String> {
    library(&app).map(|lib| lib.remove(&id).unwrap_or(0))
}

#[tauri::command]
fn update_local_track_meta(
    app: tauri::AppHandle,
    id: String,
    title: Option<String>,
    artists: Option<Vec<String>>,
) -> Result<Vec<TrackEntry>, String> {
    let lib = library(&app)?;
    lib.update_meta(&id, title, artists)
        .map_err(|e| e.to_string())?;
    Ok(lib.list())
}

#[tauri::command]
fn set_playback_active(active: bool) {
    power::set_display_sleep_blocker(active);
}

/// Terjemahkan teks via endpoint publik Google Translate (client=gtx, tanpa API key).
/// Mengikuti Metrolist/Auralys: `https://translate.googleapis.com/translate_a/single`.
/// Respons JSON: `[[["translated","source",...]],null,"auto",null,...]`.
#[tauri::command]
fn translate_google(text: String, target_lang: String) -> Result<String, String> {
    let client = reqwest::blocking::Client::new();
    let resp = client
        .get("https://translate.googleapis.com/translate_a/single")
        .query(&[
            ("client", "gtx"),
            ("sl", "auto"),
            ("tl", target_lang.as_str()),
            ("dt", "t"),
            ("q", text.as_str()),
        ])
        .timeout(std::time::Duration::from_secs(20))
        .send()
        .map_err(|e| format!("request failed: {e}"))?;
    let body = resp.text().map_err(|e| format!("read failed: {e}"))?;
    parse_google_translate(&body, &text)
}

/// Kirim scrobble / now-playing ke ListenBrainz (API terbuka, token pribadi).
/// `listen_type`: "playing_now" | "single". `listened_at`: epoch detik (optional).
#[tauri::command]
fn submit_listenbrainz(
    token: String,
    listen_type: String,
    artist: String,
    track: String,
    album: Option<String>,
    duration_ms: Option<u64>,
    listened_at: Option<u64>,
) -> Result<(), String> {
    let client = reqwest::blocking::Client::new();

    let mut payload = serde_json::Map::new();
    payload.insert("listen_type".into(), serde_json::Value::String(listen_type));

    let mut track_meta = serde_json::Map::new();
    track_meta.insert("artist_name".into(), serde_json::Value::String(artist));
    track_meta.insert("track_name".into(), serde_json::Value::String(track));
    if let Some(album) = album {
        if !album.is_empty() {
            track_meta.insert("release_name".into(), serde_json::Value::String(album));
        }
    }
    let mut additional = serde_json::Map::new();
    if let Some(d) = duration_ms {
        additional.insert("duration_ms".into(), serde_json::Value::Number(d.into()));
    }
    if !additional.is_empty() {
        track_meta.insert("additional_info".into(), serde_json::Value::Object(additional));
    }

    let mut meta = serde_json::Map::new();
    meta.insert("track_metadata".into(), serde_json::Value::Object(track_meta));
    if let Some(ts) = listened_at {
        meta.insert("listened_at".into(), serde_json::Value::Number(ts.into()));
    }

    let payload_arr = serde_json::Value::Array(vec![serde_json::Value::Object(meta)]);
    payload.insert("payload".into(), payload_arr);

    let resp = client
        .post("https://api.listenbrainz.org/1/submit-listens")
        .header("Authorization", format!("Token {token}"))
        .header("Content-Type", "application/json")
        .json(&serde_json::Value::Object(payload))
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .map_err(|e| format!("request failed: {e}"))?;
    let status = resp.status();
    let body = resp.text().unwrap_or_default();
    if status.is_success() {
        Ok(())
    } else {
        Err(format!("listenbrainz {status}: {body}"))
    }
}

/// Validasi token ListenBrainz → nama pengguna (atau error).
#[tauri::command]
fn validate_listenbrainz(token: String) -> Result<String, String> {
    let client = reqwest::blocking::Client::new();
    let resp = client
        .get("https://api.listenbrainz.org/1/validate-token")
        .header("Authorization", format!("Token {token}"))
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .map_err(|e| format!("request failed: {e}"))?;
    let body = resp.text().unwrap_or_default();
    let v: serde_json::Value =
        serde_json::from_str(&body).map_err(|e| format!("bad json: {e}"))?;
    if v.get("valid").and_then(|b| b.as_bool()).unwrap_or(false) {
        Ok(v.get("user_name").and_then(|u| u.as_str()).unwrap_or("unknown").to_string())
    } else {
        Err("Token tidak valid".to_string())
    }
}

/// Ambil lirik sinkron (TTML) dari provider publik BetterLyrics.
#[tauri::command]
fn fetch_betterlyrics(title: String, artist: String, duration: u64) -> Result<String, String> {
    let client = reqwest::blocking::Client::new();
    let resp = client
        .get("https://lyrics-api.boidu.dev/getLyrics")
        .query(&[
            ("s", title.as_str()),
            ("a", artist.as_str()),
            ("d", &duration.to_string()),
            ("al", ""),
        ])
        .timeout(std::time::Duration::from_secs(20))
        .send()
        .map_err(|e| format!("request failed: {e}"))?;
    let body = resp.text().map_err(|e| format!("read failed: {e}"))?;
    let v: serde_json::Value =
        serde_json::from_str(&body).map_err(|e| format!("bad json: {e}"))?;
    match v.get("ttml").and_then(|x| x.as_str()) {
        Some(ttml) => Ok(ttml.to_string()),
        None => Err("tidak ada lirik".to_string()),
    }
}

fn parse_google_translate(body: &str, fallback: &str) -> Result<String, String> {
    let v: serde_json::Value =
        serde_json::from_str(body).map_err(|e| format!("bad json: {e}"))?;
    let arr = v
        .get(0)
        .and_then(|a| a.as_array())
        .ok_or_else(|| "no translation".to_string())?;
    let mut out = String::new();
    for seg in arr.iter().filter_map(|s| s.as_array()) {
        if seg.len() >= 1 {
            if let Some(t) = seg[0].as_str() {
                out.push_str(t);
            }
        }
    }
    let trimmed = out.trim();
    if trimmed.is_empty() {
        Ok(fallback.to_string())
    } else {
        Ok(trimmed.to_string())
    }
}

fn library(app: &tauri::AppHandle) -> Result<LocalLibrary, String> {
    let dirs = app.path().app_data_dir().map_err(|e| e.to_string())?;
    LocalLibrary::new(&dirs).map_err(|e| e.to_string())
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

// ---------------------------------------------------------------------------
// Display sleep blocker (Windows). No-op elsewhere.
// ---------------------------------------------------------------------------

#[cfg(windows)]
mod power {
    use windows_sys::Win32::System::Power::{
        SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED,
    };

    /// Keep the display awake while audio is playing; clear it once playback stops.
    pub fn set_display_sleep_blocker(active: bool) {
        unsafe {
            if active {
                SetThreadExecutionState(ES_CONTINUOUS | ES_DISPLAY_REQUIRED);
            } else {
                SetThreadExecutionState(ES_CONTINUOUS);
            }
        }
    }
}

#[cfg(not(windows))]
mod power {
    pub fn set_display_sleep_blocker(_active: bool) {}
}

// ---------------------------------------------------------------------------
// App entry
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Custom media scheme: lyra-local://audio/<id> and lyra-local://cover/<file>
// Serves user library files so <audio>/<img> work fully offline.
// ---------------------------------------------------------------------------

fn mime_for(ext: &str) -> &'static str {
    match ext {
        "mp3" => "audio/mpeg",
        "flac" => "audio/flac",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "opus" => "audio/opus",
        "m4a" | "mp4" => "audio/mp4",
        "aac" => "audio/aac",
        "webm" => "audio/webm",
        "jpg" => "image/jpeg",
        "jpeg" => "image/jpeg",
        "png" => "image/png",
        _ => "application/octet-stream",
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    let global_shortcut = tauri_plugin_global_shortcut::Builder::new()
        .with_shortcuts([
            Shortcut::new(None, Code::MediaPlayPause),
            Shortcut::new(None, Code::MediaTrackNext),
            Shortcut::new(None, Code::MediaTrackPrevious),
        ])
        .expect("invalid media shortcut registration")
        .with_handler(|app, shortcut, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            let action = match shortcut.key {
                Code::MediaPlayPause => "play-pause",
                Code::MediaTrackNext => "next",
                Code::MediaTrackPrevious => "prev",
                _ => return,
            };
            let _ = app.emit("media-shortcut", action);
        })
        .build();

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init());
    #[cfg(windows)]
    let builder = builder.plugin(global_shortcut);
    builder
        .invoke_handler(tauri::generate_handler![
            import_local_tracks,
            list_local_tracks,
            remove_local_track,
            update_local_track_meta,
            set_playback_active,
            resolve_playlist_url,
            read_playlist_file,
            translate_google,
            submit_listenbrainz,
            validate_listenbrainz,
            lt_host_bind,
            lt_send,
            lt_guest_listen,
            lt_stop,
            fetch_betterlyrics,
            stream_search,
            stream_resolve_url,
            stream_proxy_url,
            stream_cached
        ])
        .register_asynchronous_uri_scheme_protocol("lyra-local", |ctx, request, responder| {
            let uri = request.uri();
            let host = uri.host().unwrap_or("").to_string();
            let path = uri.path().trim_start_matches('/').to_string();
            let res = (|| -> Result<tauri::http::Response<Vec<u8>>, ()> {
                let app_data = ctx.app_handle().path().app_data_dir().map_err(|_| ())?;
                let base = app_data.join("lyra");
                let (dir, kind) = match host.as_str() {
                    "audio" => (base.join("local-tracks/audio"), "audio"),
                    "cover" => (base.join("local-tracks/covers"), "cover"),
                    "saved-audio" => (base.join("saved-tracks/audio"), "audio"),
                    "saved-cover" => (base.join("saved-tracks/covers"), "cover"),
                    "cache-audio" => (base.join("cache/stream"), "audio"),
                    _ => return Err(()),
                };
                // Resolve first matching file (id without extension).
                let mut file = dir.join(&path);
                if !file.exists() && kind == "audio" {
                    let id = path.rsplit_once('.').map(|(p, _)| p).unwrap_or(&path);
                    if let Ok(rd) = std::fs::read_dir(&dir) {
                        for e in rd.flatten() {
                            let name = e.file_name().to_string_lossy().into_owned();
                            if name.starts_with(&format!("{id}.")) {
                                file = e.path();
                                break;
                            }
                        }
                    }
                }
                let bytes = std::fs::read(&file).map_err(|_| ())?;
                let ext = file
                    .extension()
                    .map(|e| e.to_string_lossy().to_lowercase())
                    .unwrap_or_default();
                Ok(tauri::http::Response::builder()
                    .header(tauri::http::header::CONTENT_TYPE, mime_for(&ext))
                    .header(tauri::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
                    .body(bytes)
                    .map_err(|_| ())?)
            })();
            match res {
                Ok(r) => responder.respond(r),
                Err(_) => responder.respond(tauri::http::Response::builder()
                    .status(tauri::http::StatusCode::NOT_FOUND)
                    .body(Vec::new())
                    .unwrap()),
            }
        })
        .setup(|app| {
            if let Ok(dir) = app.path().app_data_dir() {
                let _ = LocalLibrary::new(&dir);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Lyra");
}

// ---------------------------------------------------------------------------
// Remote playlist resolution (Spotify / YouTube Music share links)
// ---------------------------------------------------------------------------

/// A track resolved from a shared playlist URL (before local matching).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemoteTrack {
    pub title: String,
    pub artists: String,
    #[serde(default)]
    pub duration_ms: Option<u64>,
}

fn clean(text: &str) -> String {
    text.trim().trim_matches('"').trim().to_string()
}

/// Parse a YouTube Music / YouTube playlist URL into its RSS feed URL.
fn yt_feed_url(url: &str) -> Option<String> {
    // music.youtube.com/playlist?list=ID or youtube.com/playlist?list=ID
    let (_, query) = url.split_once('?')?;
    for pair in query.split('&') {
        if let Some(id) = pair.strip_prefix("list=") {
            if !id.is_empty() {
                return Some(format!(
                    "https://www.youtube.com/feeds/videos.xml?playlist_id={}",
                    id
                ));
            }
        }
    }
    None
}

/// Strip trailing parenthetical/bracket groups from a YouTube title, e.g.
/// "Song (Official Video)" -> "Song", "Song [HD]" -> "Song".
fn clean_yt_title(raw: &str) -> String {
    let mut t = raw.trim().to_string();
    loop {
        let mut trimmed = false;
        if let Some(idx) = t.rfind('(') {
            if t[idx..].ends_with(')') {
                t.truncate(idx);
                trimmed = true;
            }
        }
        if !trimmed {
            if let Some(idx) = t.rfind('[') {
                if t[idx..].ends_with(']') {
                    t.truncate(idx);
                    trimmed = true;
                }
            }
        }
        if !trimmed {
            break;
        }
        t = t.trim_end().to_string();
    }
    t
}

/// Parse an RSS/Atom YouTube feed into remote tracks.
fn parse_yt_rss(body: &str) -> Vec<RemoteTrack> {
    use quick_xml::events::Event;
    use quick_xml::Reader;
    let mut reader = Reader::from_str(body);
    let mut buf = Vec::new();
    let mut in_entry = false;
    let mut in_title = false;
    let mut in_author = false;
    let mut entry_title = String::new();
    let mut author = String::new();
    let mut out: Vec<RemoteTrack> = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) | Ok(Event::Empty(e)) => {
                match e.name().as_ref() {
                    b"entry" => in_entry = true,
                    b"title" if in_entry => in_title = true,
                    b"author" if in_entry => in_author = true,
                    b"name" if in_author => in_author = true,
                    _ => {}
                }
            }
            Ok(Event::Text(t)) => {
                let text = clean(&String::from_utf8_lossy(&t.into_inner()));
                if in_title {
                    entry_title = text;
                } else if in_author {
                    author = text;
                }
            }
            Ok(Event::End(e)) => match e.name().as_ref() {
                b"title" => in_title = false,
                b"author" if in_entry => in_author = false,
                b"name" => in_author = false,
                b"entry" => {
                    in_entry = false;
                    if !entry_title.is_empty() {
                        // Titles often look like: "Artist - Song" or "Song (Official Video)".
                        let cleaned = clean_yt_title(&entry_title);
                        let (artists, title) = match cleaned.split_once(" - ") {
                            Some((a, t)) => (
                                clean(a.trim()),
                                clean_yt_title(t.trim()),
                            ),
                            None => (String::new(), cleaned),
                        };
                        out.push(RemoteTrack { title, artists, duration_ms: None });
                    }
                    entry_title.clear();
                    author.clear();
                }
                _ => {}
            },
            Ok(Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    out
}

/// Parse a Spotify embed page into remote tracks.
fn parse_spotify_embed(body: &str) -> Vec<RemoteTrack> {
    // Extract `__NEXT_DATA__` JSON blob.
    let start = match body.find("__NEXT_DATA__") {
        Some(i) => i,
        None => return vec![],
    };
    let json_start = match body[start..].find('>') {
        Some(i) => start + i + 1,
        None => return vec![],
    };
    let json_end = match body[json_start..].find("</script>") {
        Some(i) => json_start + i,
        None => return vec![],
    };
    let payload = &body[json_start..json_end];
    let data: serde_json::Value = match serde_json::from_str(payload) {
        Ok(v) => v,
        Err(_) => return vec![],
    };
    // Spotify's embed payload has shifted between layouts; probe several paths.
    const CANDIDATES: &[&str] = &[
        "/props/pageProps/state/data/entity/trackList",
        "/props/pageProps/state/data/entity/tracks",
        "/props/pageProps/state/data/entity/items",
    ];
    let mut tl: Option<&[serde_json::Value]> = None;
    for path in CANDIDATES {
        if let Some(v) = data.pointer(path).and_then(|v| v.as_array()) {
            tl = Some(v);
            break;
        }
    }
    let tl = match tl {
        Some(tl) => tl,
        None => return vec![],
    };
    let mut out = vec![];
    for item in tl {
        let title = item
            .get("title")
            .or_else(|| item.get("name"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let subtitle = item
            .get("subtitle")
            .or_else(|| item.get("subtitle"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let duration_ms = item.get("duration").and_then(|v| v.as_u64());
        if !title.is_empty() {
            out.push(RemoteTrack { title, artists: clean(&subtitle), duration_ms });
        }
    }
    out
}

#[tauri::command]
fn resolve_playlist_url(url: String) -> Result<Vec<RemoteTrack>, String> {
    let client = reqwest::blocking::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36")
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| format!("http client: {e}"))?;

    let lower = url.to_lowercase();

    // YouTube / YouTube Music
    if lower.contains("youtube.com") || lower.contains("youtu.be") {
        let feed = yt_feed_url(&url).ok_or("URL YouTube tidak valid (butuh ?list=ID)")?;
        let resp = client.get(&feed).send().map_err(|e| format!("fetch: {e}"))?;
        let text = resp.text().map_err(|e| format!("read: {e}"))?;
        let tracks = parse_yt_rss(&text);
        if tracks.is_empty() {
            return Err("Tidak ada track ditemukan di playlist YouTube.".into());
        }
        return Ok(tracks);
    }

    // Spotify
    if lower.contains("spotify.com") {
        // Normalize to embed URL.
        let embed_url = if lower.contains("/embed/") {
            url.clone()
        } else if let Some(idx) = url.find("/playlist/") {
            // open.spotify.com/playlist/ID -> embed
            let id = &url[idx + "/playlist/".len()..];
            let id: String = id.chars().take_while(|c| c.is_alphanumeric()).collect();
            format!("https://open.spotify.com/embed/playlist/{id}")
        } else {
            return Err("URL Spotify tidak valid (butuh /playlist/ID).".into());
        };
        let resp = client.get(&embed_url).send().map_err(|e| format!("fetch: {e}"))?;
        let text = resp.text().map_err(|e| format!("read: {e}"))?;
        let tracks = parse_spotify_embed(&text);
        if tracks.is_empty() {
            return Err("Tidak ada track ditemukan di playlist Spotify.".into());
        }
        return Ok(tracks);
    }

    Err("Hanya mendukung URL playlist Spotify atau YouTube Music.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_audio_url_returns_playable_url() {
        // "Never Gonna Give You Up" — video yang selalu ada.
        let url = resolve_audio_url("dQw4w9WgXcQ");
        assert!(url.is_ok(), "resolve gagal: {:?}", url);
        let url = url.unwrap();
        assert!(url.starts_with("http"), "URL tidak valid: {url}");
    }

    fn yt_feed() -> &'static str {
        r##"<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <entry>
    <title>Kita (Official Video)</title>
    <author><name>Belanegara</name></author>
  </entry>
  <entry>
    <title>Lagu Santai [HD]</title>
    <author><name>Musikari</name></author>
  </entry>
  <entry>
    <title>Single - yang sudah bersih</title>
    <author><name>Artis X</name></author>
  </entry>
</feed>"##
    }

    #[test]
    fn yt_rss_parses_and_cleans_titles() {
        let tracks = parse_yt_rss(yt_feed());
        assert_eq!(tracks.len(), 3);
        assert_eq!(tracks[0].title, "Kita");
        assert_eq!(tracks[0].artists, "Belanegara");
        assert_eq!(tracks[1].title, "Lagu Santai");
        assert_eq!(tracks[1].artists, "Musikari");
        assert_eq!(tracks[2].title, "yang sudah bersih");
        assert_eq!(tracks[2].artists, "Single");
    }

    #[test]
    fn yt_title_clean_strips_groups() {
        assert_eq!(clean_yt_title("Song (Official Video)"), "Song");
        assert_eq!(clean_yt_title("Song [HD]"), "Song");
        assert_eq!(clean_yt_title("Song (Lyrics) (Audio)"), "Song");
        assert_eq!(clean_yt_title("Plain"), "Plain");
    }

    fn spotify_embed() -> &'static str {
        r##"<!doctype html><script id="__NEXT_DATA__" type="application/json">{
  "props": { "pageProps": { "state": { "data": { "entity": {
    "trackList": [
      { "title": "Kita", "subtitle": "Belanegara", "duration": 213000 },
      { "title": "Lagu Santai", "subtitle": "Musikari", "duration": 180000 }
    ]
  } } } } }
}</script></html>"##
    }

    #[test]
    fn spotify_embed_parses_tracklist() {
        let tracks = parse_spotify_embed(spotify_embed());
        assert_eq!(tracks.len(), 2);
        assert_eq!(tracks[0].title, "Kita");
        assert_eq!(tracks[0].artists, "Belanegara");
        assert_eq!(tracks[0].duration_ms, Some(213000));
        assert_eq!(tracks[1].title, "Lagu Santai");
    }
}

/// Read a playlist file selected via the dialog (CSV/M3U/JSON).
/// Backend read sidesteps fs-plugin scope restrictions on arbitrary paths.
#[tauri::command]
fn read_playlist_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("Gagal membaca {}: {e}", path))
}

// ---------------------------------------------------------------------------
// Listen Together (LAN lokal) — real time via UDP broadcast
// ---------------------------------------------------------------------------
//
// Tidak ada server eksternal. Model:
//   - HOST: bind UdpSocket broadcast → kirim state (per ~1s) ke
//     broadcast address (255.255.255.255:{port}).
//   - TAMU: bind UdpSocket penerima di port sama → recv_from loop → emit
//     event `lt-message` ke frontend.
// Frontend menentukan otoritas: hanya status HOST yang diterapkan tamu.
// UDP broadcast cocok untuk WiFi/hotspot yang sama; state idempotent sehingga
// pesan hilang tidak masalah.

use std::net::{SocketAddr, UdpSocket};
use std::sync::Mutex;
use std::thread;

/// Default port LAN (dikenal kedua sisi).
pub const LT_PORT: u16 = 41351;

static HOST_SOCK: Mutex<Option<UdpSocket>> = Mutex::new(None);

fn local_ip() -> Result<String, String> {
    let udp = UdpSocket::bind("0.0.0.0:0").map_err(|e| format!("udp bind: {e}"))?;
    udp.connect("8.8.8.8:80").map_err(|e| format!("udp connect: {e}"))?;
    Ok(udp.local_addr().map_err(|e| format!("local addr: {e}"))?.ip().to_string())
}

/// Host: siapkan sender broadcast. Mengembalikan IP lokal (untuk undangan).
#[tauri::command]
fn lt_host_bind() -> Result<String, String> {
    let ip = local_ip()?;
    let sock = UdpSocket::bind("0.0.0.0:0").map_err(|e| format!("bind: {e}"))?;
    sock.set_broadcast(true).map_err(|e| format!("broadcast: {e}"))?;
    *HOST_SOCK.lock().unwrap() = Some(sock);
    Ok(ip)
}

/// Host: kirim pesan JSON ke broadcast address.
#[tauri::command]
fn lt_send(msg: String) -> Result<(), String> {
    let guard = HOST_SOCK.lock().unwrap();
    let sock = guard.as_ref().ok_or("host belum dimulai")?;
    let target = SocketAddr::from(([255, 255, 255, 255], crate::LT_PORT));
    sock.send_to(msg.as_bytes(), target).map_err(|e| format!("send: {e}"))?;
    Ok(())
}

/// Tamu: mulai mendengar di LT_PORT, pesan → event `lt-message`.
#[tauri::command]
fn lt_guest_listen(app: tauri::AppHandle) -> Result<(), String> {
    let sock = UdpSocket::bind(("0.0.0.0", LT_PORT)).map_err(|e| format!("listen bind: {e}"))?;
    thread::spawn(move || {
        let mut buf = [0u8; 8192];
        loop {
            match sock.recv_from(&mut buf) {
                Ok((n, _)) => {
                    let text = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app.emit("lt-message", text);
                }
                Err(_) => break,
            }
        }
    });
    Ok(())
}

/// Stop: lepas socket host.
#[tauri::command]
fn lt_stop() {
    *HOST_SOCK.lock().unwrap() = None;
}

// ---------------------------------------------------------------------------
// YouTube streaming (yt-dlp back-end — parity dengan InnerTube/innertubex
// Auralys: cari → resolve stream audio langsung, tanpa video).
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamTrack {
    pub id: String,          // video id YouTube
    pub title: String,
    pub artists: String,
    pub duration_ms: u64,
    pub cover_url: String,
}

// ---------------------------------------------------------------------------
// YouTube streaming via rustypipe (pure-Rust InnerTube — jalan di desktop
// DAN Android tanpa biner yt-dlp/deno per-platform, alami dari teknologi
// Auralys/innertubex). Diganti subtitik: `stream_search`, `stream_resolve_url`,
// `stream_cached` dipakai frontend saat pencarian Online & putar stream.

use rustypipe::client::RustyPipe;
use rustypipe::model::YouTubeItem;

async fn rp_search(query: &str) -> Result<Vec<StreamTrack>, String> {
    let rp = RustyPipe::new();
    let result = rp.query().search(query).await.map_err(|e| format!("rustypipe search: {e}"))?;
    // result.items is Paginator<YouTubeItem>; its .items field is Vec<YouTubeItem>
    let mut tracks = Vec::new();
    for item in result.items.items {
        let YouTubeItem::Video(v) = item else {
            continue;
        };
        let id = v.id;
        if id.is_empty() {
            continue;
        }
        let dur = (v.duration.unwrap_or(0) as u64) * 1000;
        let cover = v
            .thumbnail
            .last()
            .map(|t| t.url.clone())
            .unwrap_or_default();
        let cleaned = clean_yt_title(&v.name);
        let (artists, title) = match cleaned.split_once(" - ") {
            Some((a, t)) => (clean(a.trim()), clean_yt_title(t.trim())),
            None => (String::new(), cleaned),
        };
        tracks.push(StreamTrack {
            id,
            title,
            artists,
            duration_ms: dur,
            cover_url: cover,
        });
    }
    Ok(tracks)
}

/// Cari lagu di YouTube via InnerTube (rustypipe).
#[tauri::command]
fn stream_search(_app: tauri::AppHandle, query: String) -> Result<Vec<StreamTrack>, String> {
    tokio::runtime::Runtime::new()
        .map_err(|e| format!("tokio runtime: {e}"))?
        .block_on(rp_search(&query))
}

// InnerTube player via raw HTTP with multi-client fallback (parity with
// Auralys/innertubex). Each client has distinct context + UA; when YouTube
// blocks one (403 / empty formats / requires PoToken), we fall through to the
// next. ANDROID historically returns playable plain URLs without PoToken.
const ITUBE_PLAYER: &str = "https://www.youtube.com/youtubei/v1/player";

struct ItClient {
    name: &'static str,
    version: &'static str,
    ua: &'static str,
    sdk: Option<u32>,
}

const IT_CLIENTS: &[ItClient] = &[
    ItClient {
        name: "ANDROID",
        version: "19.09.37",
        ua: "com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip",
        sdk: Some(30),
    },
    ItClient {
        name: "TVHTML5",
        version: "7.20240910.00.00",
        ua: "Mozilla/5.0 (PlayStation; PlayStation 5/2.00) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
        sdk: None,
    },
    ItClient {
        name: "IOS",
        version: "19.09.3",
        ua: "com.google.ios.youtube/19.09.3 (iPhone14,3; U; CPU iOS 17_0 like Mac OS X)",
        sdk: None,
    },
    ItClient {
        name: "WEB",
        version: "2.20240101.00.00",
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        sdk: None,
    },
];

fn itube_player(video_id: &str, c: &ItClient) -> Result<serde_json::Value, String> {
    let mut client_obj = serde_json::json!({
        "clientName": c.name,
        "clientVersion": c.version,
        "hl": "en",
        "gl": "US",
        "utcOffsetMinutes": 0,
    });
    if let Some(sdk) = c.sdk {
        client_obj["androidSdkVersion"] = serde_json::json!(sdk);
    }
    let body = serde_json::json!({
        "context": { "client": client_obj },
        "videoId": video_id,
        "contentCheckOk": true,
        "racyCheckOk": true,
    });
    let client = reqwest::blocking::Client::builder()
        .user_agent(c.ua)
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| format!("http client: {e}"))?;
    let resp = client
        .post(ITUBE_PLAYER)
        .header("Content-Type", "application/json")
        .header("X-Youtube-Client-Name", if c.name == "WEB" { "1" } else { "3" })
        .header("X-Youtube-Client-Version", c.version)
        .body(body.to_string())
        .send()
        .map_err(|e| format!("innertube player ({}) request: {e}", c.name))?;
    let status = resp.status();
    let text = resp.text().map_err(|e| format!("innertube read: {e}"))?;
    if !status.is_success() {
        return Err(format!("innertube player ({}) HTTP {}", c.name, status));
    }
    serde_json::from_str(&text)
        .map_err(|e| format!("innertube player ({}) parse: {e}", c.name))
}

/// Pick the best audio URL from an InnerTube player response (highest bitrate).
fn pick_audio_url(p: &serde_json::Value) -> Option<String> {
    let formats = p.pointer("/streamingData/adaptiveFormats")?.as_array()?;
    formats
        .iter()
        .filter_map(|f| {
            let mime = f.get("mimeType")?.as_str()?;
            if !mime.starts_with("audio/") {
                return None;
            }
            let url = f.get("url")?.as_str()?;
            let br = f.get("bitrate").and_then(|b| b.as_u64()).unwrap_or(0);
            Some((br, url.to_string()))
        })
        .max_by_key(|(br, _)| *br)
        .map(|(_, url)| url)
}

/// Fallback: rustypipe player (async) — dipakai bila resolusi HTTP multi-client
/// tidak menghasilkan URL.
async fn rp_audio_url_fallback(video_id: &str) -> Result<String, String> {
    let rp = RustyPipe::new();
    let player = rp.query().player(video_id).await.map_err(|e| format!("rustypipe player: {e}"))?;
    player
        .audio_streams
        .into_iter()
        .next()
        .map(|a| a.url)
        .ok_or_else(|| "tidak ada stream audio (rustypipe)".into())
}

/// Resolve audio stream URL with multi-client fallback. Returns the direct URL
/// from the first client that yields a playable audio format, else falls back
/// to rustypipe.
pub fn resolve_audio_url(video_id: &str) -> Result<String, String> {
    let mut last_err = "semua klien innertube gagal".to_string();
    for c in IT_CLIENTS {
        match itube_player(video_id, c) {
            Ok(p) => {
                if let Some(url) = pick_audio_url(&p) {
                    return Ok(url);
                }
                last_err = format!("innertube player ({}) tanpa format audio", c.name);
            }
            Err(e) => last_err = e,
        }
    }
    // fallback rustypipe
    tokio::runtime::Runtime::new()
        .map_err(|e| format!("tokio runtime: {e}"))?
        .block_on(rp_audio_url_fallback(video_id))
        .or(Err(last_err))
}

/// Resolve URL stream audio langsung untuk satu video via InnerTube
/// (multi-client). Dipakai oleh frontend saat streaming/cache.
#[tauri::command]
fn stream_resolve_url(_app: tauri::AppHandle, video_id: String) -> Result<String, String> {
    resolve_audio_url(&video_id)
}

/// Proxy streaming-first: resolve via multi-client, unduh penuh dengan UA
/// browser (hindari blokir langsung di WebView), simpan ke cache/stream, lalu
/// kembalikan URL `lyra-local://cache-audio/<id>.<ext>` yang siap diputar.
/// Inilah jalur putar default untuk hasil Search Online & playlist impor.
#[tauri::command]
fn stream_proxy_url(app: tauri::AppHandle, video_id: String) -> Result<String, String> {
    let base = app.path().app_data_dir().map_err(|e| format!("app-data: {e}"))?;
    let cache = base.join("lyra/cache/stream");
    std::fs::create_dir_all(&cache).map_err(|e| format!("mkdir cache: {e}"))?;
    let url = resolve_audio_url(&video_id)?;
    let ext = if url.contains("mime=audio/mp4") || url.contains(".m4a") {
        "m4a"
    } else if url.contains("mime=audio/webm") || url.contains(".webm") {
        "webm"
    } else {
        "opus"
    };
    let file = cache.join(format!("{video_id}.{ext}"));
    if file.exists() {
        return Ok(format!("lyra-local://cache-audio/{video_id}.{ext}"));
    }
    let client = reqwest::blocking::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36")
        .build()
        .map_err(|e| format!("http client: {e}"))?;
    let resp = client.get(&url).send().map_err(|e| format!("unduh stream: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("unduh stream: HTTP {}", resp.status()));
    }
    let bytes = resp.bytes().map_err(|e| format!("baca stream: {e}"))?;
    std::fs::write(&file, &bytes).map_err(|e| format!("tulis cache: {e}"))?;
    Ok(format!("lyra-local://cache-audio/{video_id}.{ext}"))
}

/// Download & cache stream ke disk (app-data/cache/stream), lalu kembalikan
/// URL `lyra-local://cache-audio/<id>.<ext>` agar bisa diputar / diputar ulang
/// offline (sama pola saved-tracks).
#[tauri::command]
fn stream_cached(app: tauri::AppHandle, video_id: String) -> Result<String, String> {
    let base = app.path().app_data_dir().map_err(|e| format!("app-data: {e}"))?;
    let cache = base.join("lyra/cache/stream");
    std::fs::create_dir_all(&cache).map_err(|e| format!("mkdir cache: {e}"))?;

    // Resolve audio URL via InnerTube (bukan unduh penuh — baru ambil URL stream).
    let url = stream_resolve_url(app.clone(), video_id.clone())?;
    let ext = if url.contains("mime=audio/mp4") || url.contains(".m4a") {
        "m4a"
    } else if url.contains("mime=audio/webm") || url.contains(".webm") {
        "webm"
    } else {
        "opus"
    };
    let file = cache.join(format!("{video_id}.{ext}"));
    if file.exists() {
        return Ok(format!("lyra-local://cache-audio/{video_id}.{ext}"));
    }
    let client = reqwest::blocking::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36")
        .build()
        .map_err(|e| format!("http client: {e}"))?;
    let resp = client.get(&url).send().map_err(|e| format!("unduh stream: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("unduh stream: HTTP {}", resp.status()));
    }
    let bytes = resp.bytes().map_err(|e| format!("baca stream: {e}"))?;
    std::fs::write(&file, &bytes).map_err(|e| format!("tulis cache: {e}"))?;
    Ok(format!("lyra-local://cache-audio/{video_id}.{ext}"))
}


