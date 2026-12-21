use base64::Engine;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::{DynamicImage, GenericImageView, ImageDecoder, ImageEncoder, ImageReader};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

use crate::photo_types::PhotoAssetInfo;

static WORKING_MAP_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

fn map_lock() -> &'static Mutex<()> {
    WORKING_MAP_LOCK.get_or_init(|| Mutex::new(()))
}

pub fn get_solstice_photos_dir(app: &AppHandle) -> PathBuf {
    let docs = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = docs.join("Solstice").join("Photos");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn get_photo_assets_dir(app: &AppHandle) -> PathBuf {
    let dir = get_solstice_photos_dir(app).join(".assets");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn get_photo_previews_dir(app: &AppHandle) -> PathBuf {
    let dir = get_solstice_photos_dir(app).join(".previews");
    let _ = fs::create_dir_all(&dir);
    dir
}

/// Crash-safe atomic file write using temp file + rename (Windows-safe fallback).
pub fn atomic_write_bytes(target: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Cannot create directory: {}", e))?;
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp = target.with_extension(format!("tmp.{}.{}", std::process::id(), stamp));
    {
        let mut f = fs::File::create(&tmp).map_err(|e| format!("Temp file create error: {}", e))?;
        f.write_all(bytes)
            .map_err(|e| format!("Temp file write error: {}", e))?;
        let _ = f.sync_all();
    }
    if fs::rename(&tmp, target).is_err() {
        let _ = fs::copy(&tmp, target).map_err(|e| format!("Atomic write fallback failed: {}", e))?;
        let _ = fs::remove_file(&tmp);
    }
    Ok(())
}

pub fn sanitize_stem(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            c if c.is_control() => ' ',
            other => other,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "Untitled".to_string()
    } else {
        trimmed.chars().take(80).collect()
    }
}

pub fn unique_project_path(photos_dir: &Path, desired_stem: &str) -> PathBuf {
    let base = sanitize_stem(desired_stem);
    let first = photos_dir.join(format!("{}.solphoto", base));
    if !first.exists() {
        return first;
    }
    for i in 1..10_000 {
        let candidate = photos_dir.join(format!("{}-{}.solphoto", base, i));
        if !candidate.exists() {
            return candidate;
        }
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    photos_dir.join(format!("{}-{}.solphoto", base, stamp))
}

fn working_map_path(photos_dir: &Path) -> PathBuf {
    photos_dir.join(".working_map.json")
}

pub fn lookup_working_copy(photos_dir: &Path, source_path: &Path) -> Option<PathBuf> {
    let _guard = map_lock().lock().ok()?;
    let canon = source_path.canonicalize().ok()?;
    let key = canon.to_string_lossy().to_string();
    let raw = fs::read_to_string(working_map_path(photos_dir)).ok()?;
    let map: HashMap<String, String> = serde_json::from_str(&raw).ok()?;
    let mapped = PathBuf::from(map.get(&key)?);
    if mapped.is_file() {
        Some(mapped)
    } else {
        None
    }
}

pub fn record_working_copy(photos_dir: &Path, source_path: &Path, project_path: &Path) {
    let Ok(_guard) = map_lock().lock() else {
        return;
    };
    let key = source_path
        .canonicalize()
        .unwrap_or_else(|_| source_path.to_path_buf())
        .to_string_lossy()
        .to_string();
    let mp = working_map_path(photos_dir);
    let mut map: HashMap<String, String> = fs::read_to_string(&mp)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    map.insert(key, project_path.to_string_lossy().to_string());
    if let Ok(json) = serde_json::to_vec_pretty(&map) {
        let _ = atomic_write_bytes(&mp, &json);
    }
}

pub fn update_working_copy_path(photos_dir: &Path, old_path: &Path, new_path: &Path) {
    let Ok(_guard) = map_lock().lock() else {
        return;
    };
    let mp = working_map_path(photos_dir);
    let mut map: HashMap<String, String> = fs::read_to_string(&mp)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let old_str = old_path.to_string_lossy().to_string();
    let new_str = new_path.to_string_lossy().to_string();
    let mut changed = false;
    for val in map.values_mut() {
        if *val == old_str {
            *val = new_str.clone();
            changed = true;
        }
    }
    if changed {
        if let Ok(json) = serde_json::to_vec_pretty(&map) {
            let _ = atomic_write_bytes(&mp, &json);
        }
    }
}

pub fn preview_file_for_project(previews_dir: &Path, project_path: &Path) -> PathBuf {
    let stem = project_path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("preview");
    previews_dir.join(format!("{}.jpg", stem))
}

pub fn read_preview_data_url(previews_dir: &Path, project_path: &Path) -> Option<String> {
    let p = preview_file_for_project(previews_dir, project_path);
    let bytes = fs::read(&p).ok()?;
    if bytes.is_empty() {
        return None;
    }
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    Some(format!("data:image/jpeg;base64,{}", b64))
}

fn generate_asset_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("asset_{:x}_{}", nanos, std::process::id())
}

/// Validates asset_id to prevent path traversal.
pub fn resolve_asset_path(assets_dir: &Path, asset_id: &str) -> Result<PathBuf, String> {
    if asset_id.is_empty()
        || !asset_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
        || asset_id.contains("..")
    {
        return Err("Invalid asset identifier".to_string());
    }
    for ext in ["png", "jpg", "webp"] {
        let p = assets_dir.join(format!("{}.{}", asset_id, ext));
        if p.is_file() {
            return Ok(p);
        }
    }
    let exact = assets_dir.join(asset_id);
    if exact.is_file() {
        return Ok(exact);
    }
    Err("Photo asset not found".to_string())
}

/// Ingests any supported image into `.assets/` with ZERO quality loss and EXIF orientation respected.
pub fn ingest_image_lossless(
    source_path: &Path,
    assets_dir: &Path,
) -> Result<(PhotoAssetInfo, DynamicImage), String> {
    let reader = ImageReader::open(source_path)
        .map_err(|e| format!("Cannot open image: {}", e))?
        .with_guessed_format()
        .map_err(|e| format!("Unsupported image format: {}", e))?;

    let format = reader.format();
    let mut decoder = reader
        .into_decoder()
        .map_err(|e| format!("Cannot decode image header: {}", e))?;
    let orientation = decoder.orientation().unwrap_or(image::metadata::Orientation::NoTransforms);
    let mut decoded = DynamicImage::from_decoder(decoder)
        .map_err(|e| format!("Failed to decode image pixels: {}", e))?;
    decoded.apply_orientation(orientation);

    let (width, height) = decoded.dimensions();
    let asset_id = generate_asset_id();
    let file_name = source_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Image")
        .to_string();

    // Fast lossless passthrough when orientation is already upright & format is browser-native.
    let can_passthrough = orientation == image::metadata::Orientation::NoTransforms
        && matches!(
            format,
            Some(image::ImageFormat::Png)
                | Some(image::ImageFormat::Jpeg)
                | Some(image::ImageFormat::WebP)
        );

    let (ext, mime, out_bytes) = if can_passthrough {
        let raw = fs::read(source_path).map_err(|e| format!("Failed to read source image: {}", e))?;
        match format {
            Some(image::ImageFormat::Jpeg) => ("jpg", "image/jpeg", raw),
            Some(image::ImageFormat::WebP) => ("webp", "image/webp", raw),
            _ => ("png", "image/png", raw),
        }
    } else {
        // Encode TIFF, BMP, GIF, or EXIF-rotated photos as 100% lossless fast PNG.
        let rgba = decoded.to_rgba8();
        let mut buf = Vec::new();
        let encoder = PngEncoder::new_with_quality(&mut buf, CompressionType::Fast, PngFilter::Adaptive);
        encoder
            .write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
            .map_err(|e| format!("Failed to write lossless asset: {}", e))?;
        ("png", "image/png", buf)
    };

    let dest = assets_dir.join(format!("{}.{}", asset_id, ext));
    atomic_write_bytes(&dest, &out_bytes)?;

    let info = PhotoAssetInfo {
        asset_id,
        width,
        height,
        mime: mime.to_string(),
        byte_size: out_bytes.len() as u64,
        file_name,
    };
    Ok((info, decoded))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_and_unique_project_paths_work() {
        assert_eq!(sanitize_stem("  My:Photo/Test*  "), "My-Photo-Test-");
        assert_eq!(sanitize_stem("..."), "Untitled");

        let dir = std::env::temp_dir().join(format!("solstice_photo_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let p1 = unique_project_path(&dir, "Sunset");
        assert!(p1.ends_with("Sunset.solphoto"));
        atomic_write_bytes(&p1, b"{}").unwrap();
        let p2 = unique_project_path(&dir, "Sunset");
        assert!(p2.ends_with("Sunset-1.solphoto"));

        let _ = fs::remove_dir_all(&dir);
    }
}
