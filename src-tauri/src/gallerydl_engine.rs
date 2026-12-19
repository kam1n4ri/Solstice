use image::codecs::jpeg::JpegEncoder;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{path::BaseDirectory, AppHandle, Manager};

#[derive(Debug, Clone, Serialize)]
pub struct GalleryItemPreview {
    pub index: usize,
    pub url: String,
    pub filename: String,
    pub extension: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GalleryUrlInfo {
    pub url: String,
    pub title: String,
    pub site: Option<String>,
    pub author: Option<String>,
    #[serde(rename = "itemCount")]
    pub item_count: usize,
    #[serde(rename = "hasMore")]
    pub has_more: bool,
    #[serde(rename = "previewItems")]
    pub preview_items: Vec<GalleryItemPreview>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DownloadGalleryPayload {
    pub url: String,
    #[serde(rename = "outputDir")]
    pub output_dir: String,
    #[serde(rename = "outputFormat", default = "default_original")]
    pub output_format: String, // "original" | "jpg" | "png" | "webp"
    #[serde(rename = "createSubfolder", default = "default_true")]
    pub create_subfolder: bool,
    #[serde(rename = "range", default)]
    pub range: Option<String>, // e.g. "1-20"
    #[serde(rename = "writeMetadata", default)]
    pub write_metadata: bool,
    #[serde(rename = "titleHint", default)]
    pub title_hint: Option<String>,
    #[serde(rename = "expectedCount", default)]
    pub expected_count: Option<usize>,
    #[serde(rename = "thumbnailUrl", default)]
    pub thumbnail_url: Option<String>,
}

fn default_original() -> String {
    "original".to_string()
}
fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize)]
pub struct GalleryProgressEvent {
    pub stage: String,
    pub detail: String,
    pub downloaded: usize,
    pub percent: u8,
}

fn gallerydl_exe_name() -> &'static str {
    if cfg!(windows) {
        "gallery-dl.exe"
    } else {
        "gallery-dl"
    }
}

pub fn resolve_gallerydl_binary(app: Option<&AppHandle>) -> PathBuf {
    let exe = gallerydl_exe_name();
    let rel = Path::new("engines").join("gallery-dl").join("bin").join(exe);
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
        return Err("Paste a photo or gallery link first.".to_string());
    }
    if !trimmed.starts_with("http://") && !trimmed.starts_with("https://") {
        return Err("Link must start with https:// or http://".to_string());
    }
    if trimmed.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("Link contains invalid spaces or control characters.".to_string());
    }
    if trimmed.to_lowercase().contains("instagram.com") {
        return Err(
            "Instagram links aren't supported because Instagram requires signing in. Try Pinterest, Reddit, Imgur, ArtStation, Unsplash, Flickr, or direct image links."
                .to_string(),
        );
    }
    Ok(trimmed.to_string())
}

fn pick_str(obj: &Value, keys: &[&str]) -> Option<String> {
    for k in keys {
        if let Some(v) = obj.get(*k) {
            if let Some(s) = v.as_str() {
                let clean = s.trim();
                if !clean.is_empty() {
                    return Some(clean.to_string());
                }
            } else if let Some(sub) = v.get("name").or_else(|| v.get("username")).and_then(Value::as_str) {
                let clean = sub.trim();
                if !clean.is_empty() {
                    return Some(clean.to_string());
                }
            }
        }
    }
    None
}

fn capitalize_site(raw: &str) -> String {
    let mut chars = raw.chars();
    match chars.next() {
        None => String::new(),
        Some(f) => f.to_uppercase().collect::<String>() + chars.as_str(),
    }
}

fn sanitize_folder_name(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control() {
                ' '
            } else {
                c
            }
        })
        .collect();
    let collapsed = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    let trimmed = collapsed.trim().trim_matches('.');
    let truncated: String = trimmed.chars().take(70).collect();
    if truncated.is_empty() {
        "Gallery".to_string()
    } else {
        truncated
    }
}

pub fn probe_gallery_url(
    app: Option<&AppHandle>,
    raw_url: &str,
) -> Result<GalleryUrlInfo, String> {
    let url = validate_http_url(raw_url)?;
    let bin = resolve_gallerydl_binary(app);

    let args = vec![
        "--dump-json".to_string(),
        "--range".to_string(),
        "1-30".to_string(),
        "--".to_string(),
        url.clone(),
    ];

    let mut cmd = Command::new(&bin);
    cmd.args(&args);
    configure_hidden(&mut cmd);

    let output = cmd.output().map_err(|e| {
        format!(
            "Could not run gallery-dl ({}): {}.",
            bin.display(),
            e
        )
    })?;

    let stdout_str = String::from_utf8_lossy(&output.stdout);
    let stderr_str = String::from_utf8_lossy(&output.stderr);
    let parsed: Value = serde_json::from_str(&stdout_str).map_err(|_| {
        stderr_str
            .lines()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Could not read photos from this link.")
            .trim()
            .to_string()
    })?;

    let arr = parsed
        .as_array()
        .ok_or_else(|| "No photos found at this link.".to_string())?;

    let mut title: Option<String> = None;
    let mut site: Option<String> = None;
    let mut author: Option<String> = None;
    let mut preview_items: Vec<GalleryItemPreview> = Vec::new();
    let mut reported_error: Option<String> = None;

    for entry in arr {
        let Some(tuple) = entry.as_array() else {
            continue;
        };
        let code = tuple.first().and_then(Value::as_i64).unwrap_or(0);
        if code == -1 {
            if let Some(err_obj) = tuple.get(1) {
                reported_error = pick_str(err_obj, &["message", "error"]);
            }
        } else if code == 2 {
            if let Some(meta) = tuple.get(1) {
                if title.is_none() {
                    title = pick_str(meta, &["title", "gallery_title", "album", "board_name", "post_title", "description", "content"]);
                }
                if site.is_none() {
                    site = pick_str(meta, &["category"]).map(|s| capitalize_site(&s));
                }
                if author.is_none() {
                    author = pick_str(meta, &["author", "username", "uploader", "user", "artist", "subreddit"]);
                }
            }
        } else if code == 3 {
            let item_url = tuple
                .get(1)
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let meta = tuple.get(2).unwrap_or(&Value::Null);
            if title.is_none() {
                title = pick_str(meta, &["title", "gallery_title", "album", "filename"]);
            }
            if site.is_none() {
                site = pick_str(meta, &["category"]).map(|s| capitalize_site(&s));
            }
            if author.is_none() {
                author = pick_str(meta, &["author", "username", "uploader", "user", "artist"]);
            }
            let ext = pick_str(meta, &["extension"]);
            let filename = pick_str(meta, &["filename"])
                .unwrap_or_else(|| format!("photo_{}", preview_items.len() + 1));
            let width = meta.get("width").and_then(Value::as_u64).map(|v| v as u32);
            let height = meta.get("height").and_then(Value::as_u64).map(|v| v as u32);
            if !item_url.is_empty() {
                preview_items.push(GalleryItemPreview {
                    index: preview_items.len() + 1,
                    url: item_url,
                    filename,
                    extension: ext,
                    width,
                    height,
                });
            }
        }
    }

    if preview_items.is_empty() {
        let err_detail = reported_error
            .or_else(|| {
                stderr_str
                    .lines()
                    .find(|l| !l.trim().is_empty())
                    .map(|l| l.trim().to_string())
            })
            .unwrap_or_else(|| "No downloadable photos were found at this link.".to_string());
        return Err(err_detail);
    }

    let item_count = preview_items.len();
    let has_more = item_count >= 30;
    let display_title = title
        .map(|t| t.lines().next().unwrap_or(&t).trim().chars().take(110).collect::<String>())
        .filter(|t| !t.is_empty())
        .or_else(|| author.clone())
        .unwrap_or_else(|| "Photo Collection".to_string());

    Ok(GalleryUrlInfo {
        url,
        title: display_title,
        site,
        author,
        item_count,
        has_more,
        preview_items: preview_items.into_iter().take(12).collect(),
    })
}

fn convert_downloaded_image(path: &Path, target_fmt: &str) -> PathBuf {
    let target = target_fmt.to_lowercase();
    if !matches!(target.as_str(), "jpg" | "png" | "webp") {
        return path.to_path_buf();
    }
    let cur_ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    // Only convert raster still images (preserve GIF animations and video clips untouched)
    if !matches!(cur_ext.as_str(), "jpg" | "jpeg" | "png" | "webp" | "bmp") {
        return path.to_path_buf();
    }
    if (target == "jpg" && (cur_ext == "jpg" || cur_ext == "jpeg")) || cur_ext == target {
        return path.to_path_buf();
    }

    let Ok(img) = image::open(path) else {
        return path.to_path_buf();
    };
    let dest = path.with_extension(&target);
    let ok = match target.as_str() {
        "jpg" => {
            let rgb = img.to_rgb8();
            fs::File::create(&dest).ok().map_or(false, |mut f| {
                let mut enc = JpegEncoder::new_with_quality(&mut f, 94);
                enc.encode(
                    rgb.as_raw(),
                    rgb.width(),
                    rgb.height(),
                    image::ExtendedColorType::Rgb8,
                )
                .is_ok()
            })
        }
        "png" => img.save_with_format(&dest, image::ImageFormat::Png).is_ok(),
        "webp" => img.save_with_format(&dest, image::ImageFormat::WebP).is_ok(),
        _ => false,
    };

    if ok && dest.is_file() {
        if dest != path {
            let _ = fs::remove_file(path);
        }
        dest
    } else {
        path.to_path_buf()
    }
}

pub fn run_gallerydl_download<F>(
    app: Option<&AppHandle>,
    payload: &DownloadGalleryPayload,
    cancel: &AtomicBool,
    mut on_progress: F,
) -> Result<(PathBuf, Vec<PathBuf>), String>
where
    F: FnMut(GalleryProgressEvent),
{
    let url = validate_http_url(&payload.url)?;
    let base_dir = PathBuf::from(&payload.output_dir);
    let dest_dir = if payload.create_subfolder {
        let folder = sanitize_folder_name(payload.title_hint.as_deref().unwrap_or("Gallery"));
        base_dir.join(folder)
    } else {
        base_dir
    };
    fs::create_dir_all(&dest_dir)
        .map_err(|e| format!("Could not create download folder: {}", e))?;

    let bin = resolve_gallerydl_binary(app);
    let mut args = vec![
        "-D".to_string(),
        dest_dir.to_string_lossy().to_string(),
        "--no-part".to_string(),
    ];

    if let Some(range) = payload.range.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        args.extend(["--range".to_string(), range.to_string()]);
    }
    if payload.write_metadata {
        args.push("--write-metadata".to_string());
    }
    args.push("--".to_string());
    args.push(url);

    let mut cmd = Command::new(&bin);
    cmd.args(&args);
    configure_hidden(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed starting gallery-dl ({}): {}", bin.display(), e))?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed reading download progress.".to_string())?;
    let stderr = child.stderr.take();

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

    let expected = payload.expected_count.unwrap_or(0);
    let mut saved_files: Vec<PathBuf> = Vec::new();
    let reader = BufReader::new(stdout);

    for line in reader.lines().map_while(Result::ok) {
        if cancel.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Download canceled.".to_string());
        }
        let cleaned = line.trim().trim_start_matches("# ").trim();
        if cleaned.is_empty() {
            continue;
        }
        let p = PathBuf::from(cleaned);
        if p.is_file() {
            let final_path = convert_downloaded_image(&p, &payload.output_format);
            if !saved_files.contains(&final_path) {
                saved_files.push(final_path);
            }
            let count = saved_files.len();
            let pct = if expected > 0 {
                ((count * 95) / expected.max(1)).clamp(5, 96) as u8
            } else {
                (15 + (count * 8).min(80)) as u8
            };
            on_progress(GalleryProgressEvent {
                stage: "download".to_string(),
                detail: format!(
                    "Saved {} {}...",
                    count,
                    if count == 1 { "photo" } else { "photos" }
                ),
                downloaded: count,
                percent: pct,
            });
        }
    }

    let status = child.wait().map_err(|e| e.to_string())?;
    let err_out = stderr_handle.join().unwrap_or_default();

    if cancel.load(Ordering::SeqCst) {
        return Err("Download canceled.".to_string());
    }
    if !status.success() && saved_files.is_empty() {
        let clean_err = err_out
            .lines()
            .rev()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Could not download photos from this link.")
            .trim()
            .to_string();
        return Err(clean_err);
    }

    Ok((dest_dir, saved_files))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_gallerydl_binary_exists_and_runs() {
        let bin = resolve_gallerydl_binary(None);
        if cfg!(all(target_os = "linux", target_arch = "x86_64"))
            || cfg!(target_os = "windows")
        {
            assert!(
                bin.is_file(),
                "Expected bundled gallery-dl binary at {} (run `npm run setup:engines`)",
                bin.display()
            );
            let out = Command::new(&bin)
                .arg("--version")
                .output()
                .expect("bundled gallery-dl should execute");
            assert!(out.status.success(), "bundled gallery-dl --version failed");
        }
    }
}
