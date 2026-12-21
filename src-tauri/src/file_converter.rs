use crate::ffmpeg_engine::resolve_ffmpeg_binary;
use crate::photo_engine::atomic_write_bytes;
use crate::recipes_io::natural_cmp;
use image::codecs::bmp::BmpEncoder;
use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::codecs::tiff::TiffEncoder;
use image::codecs::webp::WebPEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView, ImageEncoder, RgbaImage};
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::AppHandle;

const PNG_MAGIC: &[u8; 8] = b"\x89PNG\r\n\x1a\n";

#[derive(Debug, Clone, Serialize)]
pub struct ConvertFileItem {
    pub path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    pub ext: String,
    pub kind: String, // "image" | "video" | "audio"
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    pub width: Option<u32>,
    pub height: Option<u32>,
}

#[derive(Debug, Clone)]
pub struct ImageConvertOptions {
    pub format: String, // "png" | "jpg" | "webp" | "tiff" | "bmp"
    pub quality: u8,    // 60..=100 (for jpg)
    pub max_dim: Option<u32>,
}

pub fn normalize_image_format(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "jpg" | "jpeg" => "jpg",
        "webp" => "webp",
        "tif" | "tiff" => "tiff",
        "bmp" => "bmp",
        _ => "png",
    }
}

pub fn classify_file_kind(path: &Path) -> Option<&'static str> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())?;
    match ext.as_str() {
        "png" | "jpg" | "jpeg" | "webp" | "bmp" | "gif" | "tif" | "tiff" => Some("image"),
        "mp4" | "mkv" | "webm" | "mov" | "avi" | "m4v" | "flv" | "wmv" => Some("video"),
        "mp3" | "wav" | "flac" | "m4a" | "ogg" | "opus" | "aac" | "wma" => Some("audio"),
        _ => None,
    }
}

fn is_hidden_or_junk(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return true;
    };
    name.starts_with('.')
        || name.eq_ignore_ascii_case("thumbs.db")
        || name.eq_ignore_ascii_case("desktop.ini")
}

fn collect_convertible_dir(dir: &Path, out: &mut Vec<PathBuf>, depth: usize) {
    if depth > 8 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut children: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| !is_hidden_or_junk(p))
        .collect();
    children.sort_by(|a, b| {
        let an = a.file_name().and_then(|s| s.to_str()).unwrap_or("");
        let bn = b.file_name().and_then(|s| s.to_str()).unwrap_or("");
        natural_cmp(an, bn)
    });
    for p in children {
        if p.is_dir() {
            collect_convertible_dir(&p, out, depth + 1);
        } else if p.is_file() && classify_file_kind(&p).is_some() {
            out.push(p);
        }
    }
}

/// Expands files/folders into deduplicated convertible items with fast header-only image dimensions.
pub fn inspect_converter_paths(raw_paths: &[String]) -> Vec<ConvertFileItem> {
    let mut collected = Vec::new();
    for raw in raw_paths {
        let p = PathBuf::from(raw);
        if p.is_dir() {
            collect_convertible_dir(&p, &mut collected, 0);
        } else if p.is_file() && classify_file_kind(&p).is_some() {
            collected.push(p);
        }
    }

    let mut seen = HashSet::new();
    let mut items = Vec::with_capacity(collected.len());
    for p in collected {
        let key = fs::canonicalize(&p).unwrap_or_else(|_| p.clone());
        if !seen.insert(key) {
            continue;
        }
        let Some(kind) = classify_file_kind(&p) else {
            continue;
        };
        let file_name = p
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file")
            .to_string();
        let ext = p
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let file_size = fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
        let (width, height) = if kind == "image" {
            match image::image_dimensions(&p) {
                Ok((w, h)) => (Some(w), Some(h)),
                Err(_) => (None, None),
            }
        } else {
            (None, None)
        };
        items.push(ConvertFileItem {
            path: p.to_string_lossy().to_string(),
            file_name,
            ext,
            kind: kind.to_string(),
            file_size,
            width,
            height,
        });
    }
    items
}

fn is_png_file(path: &Path) -> bool {
    let Ok(mut f) = fs::File::open(path) else {
        return false;
    };
    let mut header = [0u8; 8];
    f.read_exact(&mut header).is_ok() && &header == PNG_MAGIC
}

fn is_fully_opaque(rgba: &RgbaImage) -> bool {
    rgba.as_raw().chunks_exact(4).all(|px| px[3] == 255)
}

fn rgba_to_rgb_packed(rgba: &RgbaImage) -> Vec<u8> {
    let raw = rgba.as_raw();
    let mut rgb = Vec::with_capacity((raw.len() / 4) * 3);
    for px in raw.chunks_exact(4) {
        rgb.push(px[0]);
        rgb.push(px[1]);
        rgb.push(px[2]);
    }
    rgb
}

fn rgba_on_white_rgb(rgba: &RgbaImage) -> Vec<u8> {
    if is_fully_opaque(rgba) {
        return rgba_to_rgb_packed(rgba);
    }
    let raw = rgba.as_raw();
    let mut rgb = Vec::with_capacity((raw.len() / 4) * 3);
    for px in raw.chunks_exact(4) {
        let a = px[3] as u32;
        if a == 255 {
            rgb.push(px[0]);
            rgb.push(px[1]);
            rgb.push(px[2]);
        } else if a == 0 {
            rgb.push(255);
            rgb.push(255);
            rgb.push(255);
        } else {
            let inv = 255 - a;
            rgb.push(((px[0] as u32 * a + 255 * inv + 127) / 255) as u8);
            rgb.push(((px[1] as u32 * a + 255 * inv + 127) / 255) as u8);
            rgb.push(((px[2] as u32 * a + 255 * inv + 127) / 255) as u8);
        }
    }
    rgb
}

fn maybe_resize_image(img: DynamicImage, max_dim: Option<u32>) -> DynamicImage {
    let Some(limit) = max_dim.filter(|&m| m >= 64) else {
        return img;
    };
    let (w, h) = img.dimensions();
    if w <= limit && h <= limit {
        return img;
    }
    img.resize(limit, limit, FilterType::Lanczos3)
}

/// Converts an image file cleanly offline (shared by Recipes and Toolbox File Converter).
pub fn convert_image_file(
    src_path: &Path,
    dest_path: &Path,
    opts: &ImageConvertOptions,
) -> Result<(), String> {
    let ext = normalize_image_format(&opts.format);
    let quality = opts.quality.clamp(60, 100);

    // Zero-reencode shortcut when source is already PNG and no resize is requested
    if ext == "png" && opts.max_dim.is_none() && is_png_file(src_path) {
        let bytes = fs::read(src_path).map_err(|e| format!("Failed reading image: {}", e))?;
        return atomic_write_bytes(dest_path, &bytes);
    }

    let decoded = image::open(src_path).map_err(|e| format!("Could not read image: {}", e))?;
    let resized = maybe_resize_image(decoded, opts.max_dim);
    let rgba = resized.to_rgba8();
    let (w, h) = rgba.dimensions();

    let mut encoded = Vec::new();
    match ext {
        "jpg" => {
            let rgb = rgba_on_white_rgb(&rgba);
            let mut cursor = Cursor::new(&mut encoded);
            let enc = JpegEncoder::new_with_quality(&mut cursor, quality);
            enc.write_image(&rgb, w, h, image::ExtendedColorType::Rgb8)
                .map_err(|e| format!("JPEG encoding failed: {}", e))?;
        }
        "webp" => {
            let enc = WebPEncoder::new_lossless(&mut encoded);
            if is_fully_opaque(&rgba) {
                let rgb = rgba_to_rgb_packed(&rgba);
                enc.write_image(&rgb, w, h, image::ExtendedColorType::Rgb8)
                    .map_err(|e| format!("WebP encoding failed: {}", e))?;
            } else {
                enc.write_image(rgba.as_raw(), w, h, image::ExtendedColorType::Rgba8)
                    .map_err(|e| format!("WebP encoding failed: {}", e))?;
            }
        }
        "tiff" => {
            let mut cursor = Cursor::new(&mut encoded);
            let enc = TiffEncoder::new(&mut cursor);
            if is_fully_opaque(&rgba) {
                let rgb = rgba_to_rgb_packed(&rgba);
                enc.write_image(&rgb, w, h, image::ExtendedColorType::Rgb8)
                    .map_err(|e| format!("TIFF encoding failed: {}", e))?;
            } else {
                enc.write_image(rgba.as_raw(), w, h, image::ExtendedColorType::Rgba8)
                    .map_err(|e| format!("TIFF encoding failed: {}", e))?;
            }
        }
        "bmp" => {
            let rgb = rgba_on_white_rgb(&rgba);
            let mut cursor = Cursor::new(&mut encoded);
            let enc = BmpEncoder::new(&mut cursor);
            enc.write_image(&rgb, w, h, image::ExtendedColorType::Rgb8)
                .map_err(|e| format!("BMP encoding failed: {}", e))?;
        }
        _ => {
            let enc = PngEncoder::new_with_quality(
                &mut encoded,
                CompressionType::Fast,
                PngFilter::Sub,
            );
            if is_fully_opaque(&rgba) {
                let rgb = rgba_to_rgb_packed(&rgba);
                enc.write_image(&rgb, w, h, image::ExtendedColorType::Rgb8)
                    .map_err(|e| format!("PNG encoding failed: {}", e))?;
            } else {
                enc.write_image(rgba.as_raw(), w, h, image::ExtendedColorType::Rgba8)
                    .map_err(|e| format!("PNG encoding failed: {}", e))?;
            }
        }
    }

    atomic_write_bytes(dest_path, &encoded)
}

/// Converts video or audio files offline using Solstice's bundled FFmpeg engine.
pub fn convert_media_file(
    app: Option<&AppHandle>,
    src_path: &Path,
    dest_path: &Path,
    target_format: &str,
    cancel: &AtomicBool,
) -> Result<(), String> {
    let bin = resolve_ffmpeg_binary(app);
    let fmt = target_format.trim().to_ascii_lowercase();
    let mut cmd = Command::new(&bin);
    cmd.args(["-hide_banner", "-loglevel", "error", "-y", "-i"])
        .arg(src_path);

    match fmt.as_str() {
        "mp4" => {
            cmd.args([
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
            ]);
        }
        "mkv" => {
            cmd.args([
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "192k",
            ]);
        }
        "webm" => {
            cmd.args([
                "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-deadline", "good", "-cpu-used",
                "4", "-c:a", "libopus", "-b:a", "128k",
            ]);
        }
        "gif" => {
            cmd.args([
                "-vf",
                "fps=12,scale='min(720,iw)':-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse",
            ]);
        }
        "mp3" => {
            cmd.args(["-vn", "-c:a", "libmp3lame", "-q:a", "2"]);
        }
        "wav" => {
            cmd.args(["-vn", "-c:a", "pcm_s16le"]);
        }
        "flac" => {
            cmd.args(["-vn", "-c:a", "flac"]);
        }
        "m4a" => {
            cmd.args(["-vn", "-c:a", "aac", "-b:a", "192k"]);
        }
        "ogg" => {
            cmd.args(["-vn", "-c:a", "libopus", "-b:a", "160k"]);
        }
        other => return Err(format!("Unsupported media output format '{}'.", other)),
    }

    cmd.arg(dest_path)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed starting FFmpeg converter: {}", e))?;

    loop {
        if cancel.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            let _ = fs::remove_file(dest_path);
            return Err("Conversion canceled.".to_string());
        }
        match child.try_wait() {
            Ok(Some(status)) => {
                if status.success() && dest_path.is_file() {
                    return Ok(());
                }
                let mut err_str = String::new();
                if let Some(mut se) = child.stderr.take() {
                    let _ = se.read_to_string(&mut err_str);
                }
                let _ = fs::remove_file(dest_path);
                let line = err_str
                    .lines()
                    .find(|l| !l.trim().is_empty())
                    .unwrap_or("Media conversion failed.");
                return Err(line.trim().to_string());
            }
            Ok(None) => std::thread::sleep(std::time::Duration::from_millis(80)),
            Err(e) => {
                let _ = child.kill();
                return Err(format!("Media converter failed: {}", e));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_and_resizes_images_across_formats() {
        let dir = std::env::temp_dir().join(format!("solstice-conv-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let src_png = dir.join("art.png");
        let img = RgbaImage::from_fn(200, 100, |x, y| {
            image::Rgba([(x % 255) as u8, (y % 255) as u8, 180, if x < 10 { 128 } else { 255 }])
        });
        img.save(&src_png).unwrap();

        let jpg_out = dir.join("art.jpg");
        convert_image_file(
            &src_png,
            &jpg_out,
            &ImageConvertOptions {
                format: "jpg".to_string(),
                quality: 90,
                max_dim: Some(100),
            },
        )
        .unwrap();
        let (jw, jh) = image::image_dimensions(&jpg_out).unwrap();
        assert_eq!((jw, jh), (100, 50));

        let webp_out = dir.join("art.webp");
        convert_image_file(
            &src_png,
            &webp_out,
            &ImageConvertOptions {
                format: "webp".to_string(),
                quality: 92,
                max_dim: None,
            },
        )
        .unwrap();
        assert_eq!(image::image_dimensions(&webp_out).unwrap(), (200, 100));

        let tiff_out = dir.join("art.tiff");
        convert_image_file(
            &src_png,
            &tiff_out,
            &ImageConvertOptions {
                format: "tiff".to_string(),
                quality: 92,
                max_dim: None,
            },
        )
        .unwrap();
        assert_eq!(image::image_dimensions(&tiff_out).unwrap(), (200, 100));

        let _ = fs::remove_dir_all(&dir);
    }
}
