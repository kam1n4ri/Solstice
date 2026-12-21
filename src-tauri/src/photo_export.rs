use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::codecs::tiff::TiffEncoder;
use image::codecs::webp::WebPEncoder;
use image::{ImageEncoder, RgbaImage};
use std::fs;
use std::io::Cursor;
use std::path::Path;
use tauri::ipc::Request;
use tauri::AppHandle;

use crate::photo_engine::{
    atomic_write_bytes, get_photo_assets_dir, resolve_asset_path, sanitize_stem,
};
use crate::photo_types::PhotoSaveResult;

const PNG_MAGIC: &[u8; 8] = b"\x89PNG\r\n\x1a\n";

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

fn rgba_composite_on_white_rgb(rgba: &RgbaImage) -> Vec<u8> {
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

fn encode_rgba_to_format(rgba: &RgbaImage, ext: &str, quality: u8) -> Result<Vec<u8>, String> {
    let (width, height) = rgba.dimensions();
    let mut encoded = Vec::new();
    match ext {
        "jpg" => {
            let rgb_bytes = rgba_composite_on_white_rgb(rgba);
            let mut cursor = Cursor::new(&mut encoded);
            let enc = JpegEncoder::new_with_quality(&mut cursor, quality);
            enc.write_image(&rgb_bytes, width, height, image::ExtendedColorType::Rgb8)
                .map_err(|e| e.to_string())?;
        }
        "webp" => {
            let enc = WebPEncoder::new_lossless(&mut encoded);
            if is_fully_opaque(rgba) {
                let rgb_bytes = rgba_to_rgb_packed(rgba);
                enc.write_image(&rgb_bytes, width, height, image::ExtendedColorType::Rgb8)
                    .map_err(|e| e.to_string())?;
            } else {
                enc.write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())?;
            }
        }
        "tiff" => {
            let mut cursor = Cursor::new(&mut encoded);
            let enc = TiffEncoder::new(&mut cursor);
            if is_fully_opaque(rgba) {
                let rgb_bytes = rgba_to_rgb_packed(rgba);
                enc.write_image(&rgb_bytes, width, height, image::ExtendedColorType::Rgb8)
                    .map_err(|e| e.to_string())?;
            } else {
                enc.write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())?;
            }
        }
        _ => {
            // Fast lossless PNG with Sub row filter (~8-12x faster on 65MP+ photos, 100% bit-exact lossless)
            let enc = PngEncoder::new_with_quality(
                &mut encoded,
                CompressionType::Fast,
                PngFilter::Sub,
            );
            if is_fully_opaque(rgba) {
                let rgb_bytes = rgba_to_rgb_packed(rgba);
                enc.write_image(&rgb_bytes, width, height, image::ExtendedColorType::Rgb8)
                    .map_err(|e| e.to_string())?;
            } else {
                enc.write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())?;
            }
        }
    }
    Ok(encoded)
}

fn is_png_file(path: &Path) -> bool {
    let Ok(mut f) = fs::File::open(path) else {
        return false;
    };
    use std::io::Read;
    let mut header = [0u8; 8];
    f.read_exact(&mut header).is_ok() && &header == PNG_MAGIC
}

fn format_meta(format: &str) -> (&'static str, &'static str) {
    match format.to_lowercase().as_str() {
        "jpg" | "jpeg" => ("jpg", "JPEG Image"),
        "webp" => ("webp", "WebP Image (Lossless)"),
        "tiff" | "tif" => ("tiff", "TIFF Image (Lossless)"),
        _ => ("png", "PNG Image (Lossless)"),
    }
}

fn export_canceled() -> PhotoSaveResult {
    PhotoSaveResult {
        success: false,
        file_path: None,
        file_name: None,
        canceled: Some(true),
        error: None,
    }
}

fn export_err(msg: impl Into<String>) -> PhotoSaveResult {
    PhotoSaveResult {
        success: false,
        file_path: None,
        file_name: None,
        canceled: None,
        error: Some(msg.into()),
    }
}

fn export_ok(dest: &Path) -> PhotoSaveResult {
    PhotoSaveResult {
        success: true,
        file_path: Some(dest.to_string_lossy().to_string()),
        file_name: dest.file_name().and_then(|n| n.to_str()).map(|s| s.to_string()),
        canceled: None,
        error: None,
    }
}

/// Fast direct export from an untouched full-resolution asset on disk (skips GPU readback and IPC transfer).
#[tauri::command]
pub async fn photo_export_asset(
    app: AppHandle,
    asset_id: String,
    format: String,
    quality: u8,
    default_name: String,
) -> Result<PhotoSaveResult, String> {
    let assets_dir = get_photo_assets_dir(&app);
    let safe_quality = quality.clamp(1, 100);

    tauri::async_runtime::spawn_blocking(move || {
        let src_path = match resolve_asset_path(&assets_dir, &asset_id) {
            Ok(p) => p,
            Err(e) => return export_err(e),
        };
        let (ext, filter_label) = format_meta(&format);
        let stem = sanitize_stem(&default_name);
        let save_path = rfd::FileDialog::new()
            .set_title("Export Image")
            .set_file_name(format!("{}.{}", stem, ext))
            .add_filter(filter_label, &[ext])
            .save_file();

        let Some(dest) = save_path else {
            return export_canceled();
        };

        // Zero-reencode instant lossless copy when exporting an already-lossless PNG asset to PNG
        if ext == "png" && is_png_file(&src_path) {
            return match fs::read(&src_path).and_then(|bytes| {
                atomic_write_bytes(&dest, &bytes).map_err(std::io::Error::other)
            }) {
                Ok(()) => export_ok(&dest),
                Err(e) => export_err(format!("Failed to export PNG: {}", e)),
            };
        }

        let decoded = match image::open(&src_path) {
            Ok(img) => img.to_rgba8(),
            Err(e) => return export_err(format!("Failed reading image asset: {}", e)),
        };
        let encoded = match encode_rgba_to_format(&decoded, ext, safe_quality) {
            Ok(bytes) => bytes,
            Err(e) => return export_err(format!("Image encoding failed: {}", e)),
        };
        match atomic_write_bytes(&dest, &encoded) {
            Ok(()) => export_ok(&dest),
            Err(e) => export_err(e),
        }
    })
    .await
    .map_err(|e| format!("Export worker failed: {}", e))
}

/// Receives raw full-resolution RGBA bytes via binary IPC and encodes PNG / JPG / WebP / TIFF natively in Rust.
#[tauri::command]
pub async fn photo_export_rgba_raw(request: Request<'_>) -> Result<PhotoSaveResult, String> {
    let headers = request.headers();
    let get_h = |key: &str| -> String {
        headers
            .get(key)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_string()
    };

    let width: u32 = get_h("x-photo-width")
        .parse()
        .map_err(|_| "Missing x-photo-width".to_string())?;
    let height: u32 = get_h("x-photo-height")
        .parse()
        .map_err(|_| "Missing x-photo-height".to_string())?;
    let format = get_h("x-photo-format").to_lowercase();
    let quality: u8 = get_h("x-photo-quality").parse().unwrap_or(95).clamp(1, 100);
    let default_name = urlencoding::decode(&get_h("x-photo-name"))
        .map(|s| s.into_owned())
        .unwrap_or_else(|_| "export".to_string());

    let raw_bytes: Vec<u8> = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        tauri::ipc::InvokeBody::Json(_) => {
            return Err("Expected raw RGBA binary payload".to_string());
        }
    };

    let expected = (width as usize)
        .checked_mul(height as usize)
        .and_then(|px| px.checked_mul(4))
        .ok_or_else(|| "Image dimensions overflow".to_string())?;
    if raw_bytes.len() != expected {
        return Err(format!(
            "RGBA byte length mismatch (got {}, expected {})",
            raw_bytes.len(),
            expected
        ));
    }

    tauri::async_runtime::spawn_blocking(move || {
        let (ext, filter_label) = format_meta(&format);
        let stem = sanitize_stem(&default_name);
        let save_path = rfd::FileDialog::new()
            .set_title("Export Image")
            .set_file_name(format!("{}.{}", stem, ext))
            .add_filter(filter_label, &[ext])
            .save_file();

        let Some(dest) = save_path else {
            return export_canceled();
        };

        let Some(rgba) = RgbaImage::from_raw(width, height, raw_bytes) else {
            return export_err("Invalid RGBA pixel buffer");
        };

        let encoded = match encode_rgba_to_format(&rgba, ext, quality) {
            Ok(bytes) => bytes,
            Err(e) => return export_err(format!("Image encoding failed: {}", e)),
        };

        match atomic_write_bytes(&dest, &encoded) {
            Ok(()) => export_ok(&dest),
            Err(e) => export_err(e),
        }
    })
    .await
    .map_err(|e| format!("Export worker failed: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fast_png_preserves_opaque_and_transparent_pixels_losslessly() {
        let mut opaque = RgbaImage::new(4, 3);
        for (x, y, px) in opaque.enumerate_pixels_mut() {
            *px = image::Rgba([(x * 50) as u8, (y * 70) as u8, 190, 255]);
        }
        assert!(is_fully_opaque(&opaque));
        let opaque_png = encode_rgba_to_format(&opaque, "png", 95).unwrap();
        assert!(opaque_png.starts_with(PNG_MAGIC));
        let decoded_opaque = image::load_from_memory(&opaque_png).unwrap().to_rgba8();
        assert_eq!(decoded_opaque.as_raw(), opaque.as_raw());

        let mut alpha_img = opaque.clone();
        alpha_img.put_pixel(1, 1, image::Rgba([10, 20, 30, 80]));
        assert!(!is_fully_opaque(&alpha_img));
        let alpha_png = encode_rgba_to_format(&alpha_img, "png", 95).unwrap();
        let decoded_alpha = image::load_from_memory(&alpha_png).unwrap().to_rgba8();
        assert_eq!(decoded_alpha.as_raw(), alpha_img.as_raw());
    }
}
