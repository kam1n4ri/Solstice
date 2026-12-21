use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::codecs::tiff::TiffEncoder;
use image::codecs::webp::WebPEncoder;
use image::{ImageEncoder, RgbaImage};
use std::io::Cursor;
use tauri::ipc::Request;

use crate::photo_engine::{atomic_write_bytes, sanitize_stem};
use crate::photo_types::PhotoSaveResult;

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
        let (ext, filter_label) = match format.as_str() {
            "jpg" | "jpeg" => ("jpg", "JPEG Image"),
            "webp" => ("webp", "WebP Image (Lossless)"),
            "tiff" | "tif" => ("tiff", "TIFF Image (Lossless)"),
            _ => ("png", "PNG Image (Lossless)"),
        };

        let stem = sanitize_stem(&default_name);
        let save_path = rfd::FileDialog::new()
            .set_title("Export Image")
            .set_file_name(format!("{}.{}", stem, ext))
            .add_filter(filter_label, &[ext])
            .save_file();

        let Some(dest) = save_path else {
            return PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: Some(true),
                error: None,
            };
        };

        let Some(rgba) = RgbaImage::from_raw(width, height, raw_bytes) else {
            return PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some("Invalid RGBA pixel buffer".to_string()),
            };
        };

        let mut encoded = Vec::new();
        let encode_res: Result<(), String> = match ext {
            "jpg" => {
                let mut rgb = image::RgbImage::new(width, height);
                for (x, y, px) in rgba.enumerate_pixels() {
                    let a = px[3] as f32 / 255.0;
                    let inv = 1.0 - a;
                    rgb.put_pixel(
                        x,
                        y,
                        image::Rgb([
                            (px[0] as f32 * a + 255.0 * inv).round() as u8,
                            (px[1] as f32 * a + 255.0 * inv).round() as u8,
                            (px[2] as f32 * a + 255.0 * inv).round() as u8,
                        ]),
                    );
                }
                let mut cursor = Cursor::new(&mut encoded);
                let enc = JpegEncoder::new_with_quality(&mut cursor, quality);
                rgb.write_with_encoder(enc).map_err(|e| e.to_string())
            }
            "webp" => {
                let enc = WebPEncoder::new_lossless(&mut encoded);
                enc.write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())
            }
            "tiff" => {
                let mut cursor = Cursor::new(&mut encoded);
                let enc = TiffEncoder::new(&mut cursor);
                enc.write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())
            }
            _ => {
                let enc = PngEncoder::new_with_quality(
                    &mut encoded,
                    CompressionType::Default,
                    PngFilter::Adaptive,
                );
                enc.write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())
            }
        };

        if let Err(e) = encode_res {
            return PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some(format!("Image encoding failed: {}", e)),
            };
        }

        match atomic_write_bytes(&dest, &encoded) {
            Ok(()) => PhotoSaveResult {
                success: true,
                file_path: Some(dest.to_string_lossy().to_string()),
                file_name: dest.file_name().and_then(|n| n.to_str()).map(|s| s.to_string()),
                canceled: None,
                error: None,
            },
            Err(e) => PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Export worker failed: {}", e))
}
