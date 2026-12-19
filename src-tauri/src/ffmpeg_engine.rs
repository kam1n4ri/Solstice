use serde::Serialize;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{path::BaseDirectory, AppHandle, Manager};

pub const SCAN_W: u32 = 160;
pub const SCAN_H: u32 = 90;

#[derive(Debug, Clone, Serialize)]
pub struct VideoMetaInfo {
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    #[serde(rename = "durationSec")]
    pub duration_sec: f64,
    pub width: u32,
    pub height: u32,
    #[serde(rename = "ffmpegReady")]
    pub ffmpeg_ready: bool,
}

pub struct RawScanFrame {
    pub timestamp: f64,
    /// `SCAN_W * SCAN_H * 3` raw RGB24 bytes.
    pub rgb: Vec<u8>,
}

fn ffmpeg_exe_name() -> &'static str {
    if cfg!(windows) {
        "ffmpeg.exe"
    } else {
        "ffmpeg"
    }
}

/// Resolves bundled FFmpeg first, falling back cleanly to system PATH.
pub fn resolve_ffmpeg_binary(app: Option<&AppHandle>) -> PathBuf {
    let exe = ffmpeg_exe_name();
    let rel = Path::new("engines").join("ffmpeg").join("bin").join(exe);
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

fn parse_duration_from_ffmpeg(stderr: &str) -> f64 {
    for line in stderr.lines() {
        if let Some(pos) = line.find("Duration:") {
            let rest = &line[pos + "Duration:".len()..];
            let token = rest.split(',').next().unwrap_or("").trim();
            let parts: Vec<&str> = token.split(':').collect();
            if parts.len() == 3 {
                let h: f64 = parts[0].trim().parse().unwrap_or(0.0);
                let m: f64 = parts[1].trim().parse().unwrap_or(0.0);
                let s: f64 = parts[2].trim().parse().unwrap_or(0.0);
                let total = h * 3600.0 + m * 60.0 + s;
                if total > 0.0 {
                    return total;
                }
            }
        }
    }
    0.0
}

fn parse_dimensions_from_ffmpeg(stderr: &str) -> (u32, u32) {
    for line in stderr.lines() {
        if !line.contains("Video:") {
            continue;
        }
        for tok in line.split(|c: char| c == ',' || c == ' ') {
            let clean = tok.trim();
            if let Some((w_str, h_str)) = clean.split_once('x') {
                if let (Ok(w), Ok(h)) = (w_str.parse::<u32>(), h_str.parse::<u32>()) {
                    if w >= 160 && h >= 120 && w <= 16384 && h <= 16384 {
                        return (w, h);
                    }
                }
            }
        }
    }
    (0, 0)
}

pub fn probe_video_info(app: Option<&AppHandle>, video_path: &Path) -> Result<VideoMetaInfo, String> {
    if !video_path.is_file() {
        return Err("Selected video file does not exist.".to_string());
    }
    let meta = fs::metadata(video_path).map_err(|e| e.to_string())?;
    let file_name = video_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Video")
        .to_string();

    let bin = resolve_ffmpeg_binary(app);
    let mut cmd = Command::new(&bin);
    cmd.args(["-hide_banner", "-i"]).arg(video_path);
    configure_hidden(&mut cmd);

    let output = match cmd.output() {
        Ok(o) => o,
        Err(_) => {
            return Ok(VideoMetaInfo {
                file_path: video_path.to_string_lossy().to_string(),
                file_name,
                file_size: meta.len(),
                duration_sec: 0.0,
                width: 0,
                height: 0,
                ffmpeg_ready: false,
            });
        }
    };

    let stderr = String::from_utf8_lossy(&output.stderr);
    let duration_sec = parse_duration_from_ffmpeg(&stderr);
    let (width, height) = parse_dimensions_from_ffmpeg(&stderr);

    Ok(VideoMetaInfo {
        file_path: video_path.to_string_lossy().to_string(),
        file_name,
        file_size: meta.len(),
        duration_sec,
        width,
        height,
        ffmpeg_ready: true,
    })
}

/// Pass 1 (Ultra-fast): Pipes tiny `160x90` RGB24 frames directly from FFmpeg into RAM.
/// Uses `-skip_frame nokey` or fast keyframe/low-res decode? No: `-vf fps=...,scale=160:90`
/// with `-threads 0` decodes a 95-minute 720p video in seconds with zero disk JPEG writes!
pub fn stream_lowres_scan_frames<F>(
    app: Option<&AppHandle>,
    video_path: &Path,
    interval_sec: f64,
    start_sec: Option<f64>,
    end_sec: Option<f64>,
    cancel: &AtomicBool,
    mut on_frame_count: F,
) -> Result<Vec<RawScanFrame>, String>
where
    F: FnMut(usize),
{
    let bin = resolve_ffmpeg_binary(app);
    let safe_interval = interval_sec.clamp(1.0, 10.0);
    let fps = 1.0 / safe_interval;
    let start = start_sec.unwrap_or(0.0).max(0.0);

    let mut cmd = Command::new(&bin);
    cmd.args(["-hide_banner", "-loglevel", "error", "-threads", "0"]);
    if start > 0.0 {
        cmd.args(["-ss", &format!("{:.2}", start)]);
    }
    if let Some(end) = end_sec {
        if end > start + 1.0 {
            cmd.args(["-to", &format!("{:.2}", end)]);
        }
    }
    let vf = format!("fps={:.4},scale={}:{}:flags=fast_bilinear", fps, SCAN_W, SCAN_H);
    cmd.arg("-i")
        .arg(video_path)
        .args([
            "-an",
            "-sn",
            "-dn",
            "-vf",
            &vf,
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "pipe:1",
        ]);
    configure_hidden(&mut cmd);

    let mut child = cmd.spawn().map_err(|e| {
        format!(
            "Could not start FFmpeg ({}): {}.",
            bin.display(),
            e
        )
    })?;

    let mut stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to read FFmpeg video stream.".to_string())?;

    let frame_bytes = (SCAN_W * SCAN_H * 3) as usize;
    let mut frames = Vec::new();
    let mut buf = vec![0u8; frame_bytes];

    loop {
        if cancel.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Scan canceled.".to_string());
        }
        let mut filled = 0usize;
        while filled < frame_bytes {
            match stdout.read(&mut buf[filled..]) {
                Ok(0) => break,
                Ok(n) => filled += n,
                Err(e) => {
                    let _ = child.kill();
                    return Err(format!("Error reading video stream: {}", e));
                }
            }
        }
        if filled < frame_bytes {
            break;
        }
        let idx = frames.len();
        frames.push(RawScanFrame {
            timestamp: start + (idx as f64) * safe_interval,
            rgb: buf.clone(),
        });
        if frames.len() % 25 == 0 {
            on_frame_count(frames.len());
        }
    }

    let status = child.wait().map_err(|e| e.to_string())?;
    if !status.success() && frames.is_empty() {
        let mut err_str = String::new();
        if let Some(mut se) = child.stderr.take() {
            let _ = se.read_to_string(&mut err_str);
        }
        return Err(format!("FFmpeg failed scanning video: {}", err_str.trim()));
    }

    if frames.is_empty() {
        return Err("No video frames could be read from this file.".to_string());
    }
    Ok(frames)
}

/// Pass 2 (Instant seek): Extracts ONE crisp full-HD JPEG at an exact timestamp (`-ss` before `-i`).
pub fn extract_single_hd_frame(
    app: Option<&AppHandle>,
    video_path: &Path,
    timestamp_sec: f64,
    max_width: u32,
    out_path: &Path,
) -> Result<(), String> {
    let bin = resolve_ffmpeg_binary(app);
    let vf = format!("scale='min({},iw)':-2", max_width.clamp(640, 1920));
    let mut cmd = Command::new(&bin);
    cmd.args([
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        &format!("{:.2}", timestamp_sec.max(0.0)),
        "-i",
    ])
    .arg(video_path)
    .args(["-frames:v", "1", "-vf", &vf, "-q:v", "2", "-y"])
    .arg(out_path);
    configure_hidden(&mut cmd);

    let out = cmd.output().map_err(|e| format!("FFmpeg seek failed: {}", e))?;
    if !out.status.success() || !out_path.is_file() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!(
            "Failed capturing frame at {:.1}s: {}",
            timestamp_sec,
            err.trim()
        ));
    }
    Ok(())
}

/// Instant in-memory JPEG seek for live video scrubbing (zero temp files written to disk).
pub fn extract_preview_frame_jpeg(
    app: Option<&AppHandle>,
    video_path: &Path,
    timestamp_sec: f64,
    max_width: u32,
) -> Result<Vec<u8>, String> {
    let bin = resolve_ffmpeg_binary(app);
    let vf = format!("scale='min({},iw)':-2", max_width.clamp(480, 1440));
    let mut cmd = Command::new(&bin);
    cmd.args([
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        &format!("{:.2}", timestamp_sec.max(0.0)),
        "-i",
    ])
    .arg(video_path)
    .args([
        "-frames:v",
        "1",
        "-vf",
        &vf,
        "-f",
        "image2pipe",
        "-vcodec",
        "mjpeg",
        "-q:v",
        "4",
        "pipe:1",
    ]);
    configure_hidden(&mut cmd);

    let out = cmd.output().map_err(|e| format!("FFmpeg preview failed: {}", e))?;
    if !out.status.success() || out.stdout.is_empty() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!(
            "Could not preview frame at {:.1}s: {}",
            timestamp_sec,
            err.trim()
        ));
    }
    Ok(out.stdout)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_ffmpeg_binary_exists_and_runs() {
        let bin = resolve_ffmpeg_binary(None);
        assert!(
            bin.is_file(),
            "Expected bundled FFmpeg binary to exist at {} (run `npm run setup:engines`)",
            bin.display()
        );
        let out = Command::new(&bin)
            .arg("-version")
            .output()
            .expect("bundled ffmpeg should execute");
        assert!(out.status.success(), "bundled ffmpeg -version failed");
        let stdout = String::from_utf8_lossy(&out.stdout);
        assert!(stdout.contains("ffmpeg version"), "unexpected output: {}", stdout);
    }
}
