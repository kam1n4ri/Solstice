use crate::ffmpeg_engine::resolve_ffmpeg_binary;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeSet;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{path::BaseDirectory, AppHandle, Manager};

#[derive(Debug, Clone, Serialize)]
pub struct PlaylistEntryPreview {
    pub index: usize,
    pub title: String,
    #[serde(rename = "durationSec")]
    pub duration_sec: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MediaUrlInfo {
    pub url: String,
    pub title: String,
    pub uploader: Option<String>,
    #[serde(rename = "durationSec")]
    pub duration_sec: Option<f64>,
    #[serde(rename = "thumbnailUrl")]
    pub thumbnail_url: Option<String>,
    pub extractor: Option<String>,
    #[serde(rename = "isPlaylist")]
    pub is_playlist: bool,
    #[serde(rename = "playlistCount")]
    pub playlist_count: usize,
    pub entries: Vec<PlaylistEntryPreview>,
    #[serde(rename = "availableHeights")]
    pub available_heights: Vec<u32>,
    #[serde(rename = "subtitleLangs")]
    pub subtitle_langs: Vec<String>,
    #[serde(rename = "ytdlpReady")]
    pub ytdlp_ready: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DownloadMediaPayload {
    pub url: String,
    #[serde(rename = "outputDir")]
    pub output_dir: String,
    pub mode: String, // "video" | "audio"
    #[serde(rename = "videoQuality", default = "default_quality")]
    pub video_quality: String, // "best" | "2160" | "1440" | "1080" | "720" | "480" | "360"
    #[serde(rename = "videoFormat", default = "default_video_fmt")]
    pub video_format: String, // "mp4" | "mkv" | "webm"
    #[serde(rename = "audioFormat", default = "default_audio_fmt")]
    pub audio_format: String, // "mp3" | "m4a" | "opus" | "wav" | "flac"
    #[serde(rename = "audioQuality", default = "default_audio_qual")]
    pub audio_quality: String, // "0" | "192K" | "128K"
    #[serde(rename = "subtitleMode", default = "default_sub_mode")]
    pub subtitle_mode: String, // "none" | "embed" | "srt"
    #[serde(rename = "subtitleLang", default = "default_sub_lang")]
    pub subtitle_lang: String, // e.g. "en"
    #[serde(rename = "embedThumbnail", default)]
    pub embed_thumbnail: bool,
    #[serde(rename = "embedMetadata", default = "default_true")]
    pub embed_metadata: bool,
    #[serde(rename = "skipSponsors", default)]
    pub skip_sponsors: bool,
    #[serde(rename = "downloadPlaylist", default)]
    pub download_playlist: bool,
    #[serde(rename = "playlistRange", default)]
    pub playlist_range: Option<String>,
    #[serde(rename = "trimStart", default)]
    pub trim_start: Option<String>,
    #[serde(rename = "trimEnd", default)]
    pub trim_end: Option<String>,
    #[serde(rename = "cookiesBrowser", default)]
    pub cookies_browser: Option<String>, // "chrome" | "firefox" | "edge" | "brave"
    #[serde(rename = "titleHint", default)]
    pub title_hint: Option<String>,
    #[serde(rename = "thumbnailUrl", default)]
    pub thumbnail_url: Option<String>,
}

fn default_quality() -> String {
    "1080".to_string()
}
fn default_video_fmt() -> String {
    "mp4".to_string()
}
fn default_audio_fmt() -> String {
    "mp3".to_string()
}
fn default_audio_qual() -> String {
    "0".to_string()
}
fn default_sub_mode() -> String {
    "none".to_string()
}
fn default_sub_lang() -> String {
    "en".to_string()
}
fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize)]
pub struct DownloadProgressEvent {
    pub stage: String,
    pub detail: String,
    pub percent: u8,
    pub speed: Option<String>,
    pub eta: Option<String>,
}

fn ytdlp_exe_name() -> &'static str {
    if cfg!(windows) {
        "yt-dlp.exe"
    } else {
        "yt-dlp"
    }
}

pub fn resolve_ytdlp_binary(app: Option<&AppHandle>) -> PathBuf {
    let exe = ytdlp_exe_name();
    let rel = Path::new("engines").join("yt-dlp").join("bin").join(exe);
    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.exists() {
                return path;
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.exists() {
                return nested;
            }
        }
    }
    let dev_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel);
    if dev_path.exists() {
        return dev_path;
    }
    PathBuf::from(exe)
}

fn configure_hidden(cmd: &mut Command) {
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
}

fn validate_http_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Paste a video or playlist link first.".to_string());
    }
    if !trimmed.starts_with("http://") && !trimmed.starts_with("https://") {
        return Err("Link must start with https:// or http://".to_string());
    }
    if trimmed.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("Link contains invalid spaces or control characters.".to_string());
    }
    Ok(trimmed.to_string())
}

pub fn probe_media_url(app: Option<&AppHandle>, raw_url: &str) -> Result<MediaUrlInfo, String> {
    let url = validate_http_url(raw_url)?;
    let bin = resolve_ytdlp_binary(app);

    let mut cmd = Command::new(&bin);
    cmd.args([
        "--dump-single-json",
        "--no-warnings",
        "--skip-download",
        "--flat-playlist",
        "--playlist-end",
        "40",
        "--",
        &url,
    ]);
    configure_hidden(&mut cmd);

    let output = cmd.output().map_err(|e| {
        format!("Could not run yt-dlp ({}): {}", bin.display(), e)
    })?;
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        let first_line = err
            .lines()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Could not fetch link information.");
        return Err(first_line.replace("ERROR:", "").trim().to_string());
    }

    let json: Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Failed parsing video info: {}", e))?;

    let is_playlist = json.get("_type").and_then(Value::as_str) == Some("playlist")
        || json.get("entries").and_then(Value::as_array).is_some();

    let mut entries = Vec::new();
    if let Some(arr) = json.get("entries").and_then(Value::as_array) {
        for (i, item) in arr.iter().enumerate() {
            if let Some(title) = item.get("title").and_then(Value::as_str) {
                entries.push(PlaylistEntryPreview {
                    index: i + 1,
                    title: title.to_string(),
                    duration_sec: item.get("duration").and_then(Value::as_f64),
                });
            }
        }
    }

    let mut heights = BTreeSet::new();
    if let Some(formats) = json.get("formats").and_then(Value::as_array) {
        for f in formats {
            if let Some(h) = f.get("height").and_then(Value::as_u64) {
                if h >= 144 && h <= 4320 {
                    heights.insert(h as u32);
                }
            }
        }
    }
    let mut available_heights: Vec<u32> = heights.into_iter().collect();
    available_heights.sort_by(|a, b| b.cmp(a));

    let mut sub_set = BTreeSet::new();
    for key in ["subtitles", "automatic_captions"] {
        if let Some(obj) = json.get(key).and_then(Value::as_object) {
            for lang in obj.keys() {
                if lang.len() <= 8 && !lang.contains("live_chat") {
                    sub_set.insert(lang.clone());
                }
            }
        }
    }

    let thumb = json
        .get("thumbnail")
        .and_then(Value::as_str)
        .map(|s| s.to_string())
        .or_else(|| {
            json.get("thumbnails")
                .and_then(Value::as_array)
                .and_then(|arr| arr.last())
                .and_then(|t| t.get("url"))
                .and_then(Value::as_str)
                .map(|s| s.to_string())
        });

    let playlist_count = json
        .get("playlist_count")
        .and_then(Value::as_u64)
        .map(|v| v as usize)
        .unwrap_or(entries.len());

    Ok(MediaUrlInfo {
        url,
        title: json
            .get("title")
            .and_then(Value::as_str)
            .unwrap_or("Untitled Media")
            .to_string(),
        uploader: json
            .get("uploader")
            .or_else(|| json.get("channel"))
            .and_then(Value::as_str)
            .map(|s| s.to_string()),
        duration_sec: json.get("duration").and_then(Value::as_f64),
        thumbnail_url: thumb,
        extractor: json
            .get("extractor_key")
            .or_else(|| json.get("extractor"))
            .and_then(Value::as_str)
            .map(|s| s.to_string()),
        is_playlist,
        playlist_count,
        entries,
        available_heights,
        subtitle_langs: sub_set.into_iter().take(24).collect(),
        ytdlp_ready: true,
    })
}

pub fn build_format_label(p: &DownloadMediaPayload) -> String {
    if p.mode == "audio" {
        format!("{} Audio", p.audio_format.to_uppercase())
    } else {
        let q = if p.video_quality == "best" {
            "Best".to_string()
        } else {
            format!("{}p", p.video_quality)
        };
        format!("{} · {}", p.video_format.to_uppercase(), q)
    }
}

pub fn build_ytdlp_args(
    app: Option<&AppHandle>,
    payload: &DownloadMediaPayload,
    url: &str,
) -> Result<Vec<String>, String> {
    let mut args = vec![
        "--newline".to_string(),
        "--no-warnings".to_string(),
        "--progress".to_string(),
        "--progress-template".to_string(),
        "download:SOLSTICE_PROG|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s".to_string(),
        "--print".to_string(),
        "after_move:SOLSTICE_FILE|%(filepath)s".to_string(),
        "-P".to_string(),
        payload.output_dir.clone(),
        "-o".to_string(),
        "%(title).140B.%(ext)s".to_string(),
    ];

    // Always point yt-dlp at our bundled FFmpeg so merging/conversion works on any PC
    let ffmpeg_bin = resolve_ffmpeg_binary(app);
    if ffmpeg_bin.is_file() {
        if let Some(dir) = ffmpeg_bin.parent() {
            args.push("--ffmpeg-location".to_string());
            args.push(dir.to_string_lossy().to_string());
        }
    }

    if payload.download_playlist {
        args.push("--yes-playlist".to_string());
        if let Some(range) = payload.playlist_range.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            args.push("--playlist-items".to_string());
            args.push(range.to_string());
        }
    } else {
        args.push("--no-playlist".to_string());
    }

    if payload.mode == "audio" {
        let fmt = match payload.audio_format.as_str() {
            "m4a" | "opus" | "wav" | "flac" => payload.audio_format.as_str(),
            _ => "mp3",
        };
        args.extend([
            "-f".to_string(),
            "bestaudio/best".to_string(),
            "-x".to_string(),
            "--audio-format".to_string(),
            fmt.to_string(),
            "--audio-quality".to_string(),
            payload.audio_quality.clone(),
        ]);
    } else {
        let vfmt = match payload.video_format.as_str() {
            "mkv" | "webm" => payload.video_format.as_str(),
            _ => "mp4",
        };
        let sel = match payload.video_quality.parse::<u32>() {
            Ok(h) if h >= 144 => {
                if vfmt == "mp4" {
                    format!(
                        "bestvideo[height<={}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<={}]+bestaudio/best[height<={}]/best",
                        h, h, h
                    )
                } else {
                    format!("bestvideo[height<={}]+bestaudio/best[height<={}]/best", h, h)
                }
            }
            _ => {
                if vfmt == "mp4" {
                    "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best".to_string()
                } else {
                    "bestvideo+bestaudio/best".to_string()
                }
            }
        };
        args.extend([
            "-f".to_string(),
            sel,
            "--merge-output-format".to_string(),
            vfmt.to_string(),
        ]);
    }

    if payload.subtitle_mode == "embed" || payload.subtitle_mode == "srt" {
        let lang = if payload.subtitle_lang.trim().is_empty() {
            "en"
        } else {
            payload.subtitle_lang.trim()
        };
        args.extend([
            "--write-subs".to_string(),
            "--write-auto-subs".to_string(),
            "--sub-langs".to_string(),
            lang.to_string(),
        ]);
        if payload.subtitle_mode == "embed" && payload.mode != "audio" {
            args.push("--embed-subs".to_string());
        } else {
            args.extend(["--convert-subs".to_string(), "srt".to_string()]);
        }
    }

    if payload.embed_thumbnail {
        args.push("--embed-thumbnail".to_string());
    }
    if payload.embed_metadata {
        args.push("--embed-metadata".to_string());
        if payload.mode != "audio" {
            args.push("--embed-chapters".to_string());
        }
    }
    if payload.skip_sponsors {
        args.extend(["--sponsorblock-remove".to_string(), "sponsor".to_string()]);
    }

    let start = payload.trim_start.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let end = payload.trim_end.as_deref().map(str::trim).filter(|s| !s.is_empty());
    if start.is_some() || end.is_some() {
        let s = start.unwrap_or("0:00");
        let e = end.unwrap_or("inf");
        args.extend([
            "--download-sections".to_string(),
            format!("*{}-{}", s, e),
        ]);
    }

    if let Some(browser) = payload.cookies_browser.as_deref().map(str::trim) {
        if matches!(browser, "chrome" | "firefox" | "edge" | "brave" | "chromium" | "safari") {
            args.extend(["--cookies-from-browser".to_string(), browser.to_string()]);
        }
    }

    args.push("--".to_string());
    args.push(url.to_string());
    Ok(args)
}

pub fn run_ytdlp_download<F>(
    app: Option<&AppHandle>,
    payload: &DownloadMediaPayload,
    cancel: &AtomicBool,
    mut on_progress: F,
) -> Result<Vec<PathBuf>, String>
where
    F: FnMut(DownloadProgressEvent),
{
    let url = validate_http_url(&payload.url)?;
    let out_dir = PathBuf::from(&payload.output_dir);
    std::fs::create_dir_all(&out_dir)
        .map_err(|e| format!("Could not create download folder: {}", e))?;

    let bin = resolve_ytdlp_binary(app);
    let args = build_ytdlp_args(app, payload, &url)?;

    let mut cmd = Command::new(&bin);
    cmd.args(&args);
    configure_hidden(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed starting yt-dlp ({}): {}", bin.display(), e))?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed reading download progress.".to_string())?;
    let stderr = child.stderr.take();

    // Drain stderr in background so pipe never stalls
    let stderr_handle = std::thread::spawn(move || {
        let mut collected = String::new();
        if let Some(se) = stderr {
            let reader = BufReader::new(se);
            for line in reader.lines().map_while(Result::ok) {
                if collected.len() < 4000 {
                    collected.push_str(&line);
                    collected.push('\n');
                }
            }
        }
        collected
    });

    let mut saved_files: Vec<PathBuf> = Vec::new();
    let reader = BufReader::new(stdout);
    for line in reader.lines().map_while(Result::ok) {
        if cancel.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Download canceled.".to_string());
        }
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("SOLSTICE_PROG|") {
            let parts: Vec<&str> = rest.split('|').collect();
            let pct_num = parts
                .first()
                .and_then(|s| s.trim().trim_end_matches('%').parse::<f32>().ok())
                .unwrap_or(0.0);
            let speed = parts
                .get(1)
                .map(|s| s.trim())
                .filter(|s| !s.is_empty() && *s != "NA" && *s != "Unknown")
                .map(|s| s.to_string());
            let eta = parts
                .get(2)
                .map(|s| s.trim())
                .filter(|s| !s.is_empty() && *s != "NA" && *s != "Unknown")
                .map(|s| s.to_string());
            let pct = (pct_num.clamp(0.0, 99.0)).round() as u8;
            on_progress(DownloadProgressEvent {
                stage: "download".to_string(),
                detail: format!("Downloading... {}%", pct),
                percent: pct.max(2),
                speed,
                eta,
            });
        } else if let Some(file_str) = trimmed.strip_prefix("SOLSTICE_FILE|") {
            let p = PathBuf::from(file_str.trim());
            if p.is_file() && !saved_files.contains(&p) {
                saved_files.push(p);
            }
        } else if trimmed.contains("[Merger]") || trimmed.contains("[ExtractAudio]") {
            on_progress(DownloadProgressEvent {
                stage: "merge".to_string(),
                detail: "Finishing & merging with FFmpeg...".to_string(),
                percent: 96,
                speed: None,
                eta: None,
            });
        }
    }

    let status = child.wait().map_err(|e| e.to_string())?;
    let err_out = stderr_handle.join().unwrap_or_default();

    if cancel.load(Ordering::SeqCst) {
        return Err("Download canceled.".to_string());
    }
    if !status.success() {
        let clean_err = err_out
            .lines()
            .rev()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Download failed.")
            .replace("ERROR:", "")
            .trim()
            .to_string();
        return Err(clean_err);
    }

    Ok(saved_files)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_ytdlp_binary_exists_and_runs() {
        let bin = resolve_ytdlp_binary(None);
        assert!(
            bin.is_file(),
            "Expected bundled yt-dlp binary at {} (run `npm run setup:engines`)",
            bin.display()
        );
        let out = Command::new(&bin)
            .arg("--version")
            .output()
            .expect("bundled yt-dlp should execute");
        assert!(out.status.success(), "bundled yt-dlp --version failed");
        let stdout = String::from_utf8_lossy(&out.stdout);
        assert!(stdout.trim().starts_with("20"), "unexpected yt-dlp version: {}", stdout);
    }
}
