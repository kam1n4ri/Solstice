use base64::Engine;
use image::imageops::FilterType;
use image::{codecs::jpeg::JpegEncoder, DynamicImage, GenericImageView, ImageReader, RgbaImage};
use serde::Serialize;
use std::fs;
use std::io::Cursor;
use std::path::Path;

#[derive(Debug, Serialize)]
pub struct ImageThumbnailResult {
    pub success: bool,
    pub width: u32,
    pub height: u32,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    #[serde(rename = "dataUrl")]
    pub data_url: Option<String>,
    pub error: Option<String>,
}

/// Composites semi-transparent RGBA pixels onto a clean white matte for JPEG previews.
fn flatten_to_rgb8(img: DynamicImage) -> image::RgbImage {
    match img {
        DynamicImage::ImageRgb8(rgb) => rgb,
        other => {
            let rgba: RgbaImage = other.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut rgb = image::RgbImage::new(w, h);
            for (x, y, px) in rgba.enumerate_pixels() {
                let a = px[3] as f32 / 255.0;
                let inv = 1.0 - a;
                let r = (px[0] as f32 * a + 255.0 * inv).round() as u8;
                let g = (px[1] as f32 * a + 255.0 * inv).round() as u8;
                let b = (px[2] as f32 * a + 255.0 * inv).round() as u8;
                rgb.put_pixel(x, y, image::Rgb([r, g, b]));
            }
            rgb
        }
    }
}

pub fn build_thumbnail_jpeg(path: &Path, max_dim: u32) -> Result<(Vec<u8>, u32, u32, u64), String> {
    let meta = fs::metadata(path).map_err(|e| format!("Cannot stat image: {}", e))?;
    let file_size = meta.len();

    let reader = ImageReader::open(path)
        .map_err(|e| format!("Failed to open image: {}", e))?
        .with_guessed_format()
        .map_err(|e| format!("Unsupported image format: {}", e))?;

    let decoded = reader
        .decode()
        .map_err(|e| format!("Failed to decode image: {}", e))?;
    let (orig_w, orig_h) = decoded.dimensions();

    let safe_max = max_dim.clamp(64, 1024);
    let resized = if orig_w > safe_max || orig_h > safe_max {
        decoded.resize(safe_max, safe_max, FilterType::Triangle)
    } else {
        decoded
    };

    let rgb = flatten_to_rgb8(resized);
    let mut out = Cursor::new(Vec::new());
    let encoder = JpegEncoder::new_with_quality(&mut out, 85);
    rgb.write_with_encoder(encoder)
        .map_err(|e| format!("Failed to encode thumbnail: {}", e))?;

    Ok((out.into_inner(), orig_w, orig_h, file_size))
}

#[tauri::command]
pub async fn image_generate_thumbnail(
    file_path: String,
    max_dimension: Option<u32>,
) -> Result<ImageThumbnailResult, String> {
    let max_dim = max_dimension.unwrap_or(420);
    tauri::async_runtime::spawn_blocking(move || {
        match build_thumbnail_jpeg(Path::new(&file_path), max_dim) {
            Ok((jpeg_bytes, width, height, file_size)) => {
                let encoded = base64::engine::general_purpose::STANDARD.encode(jpeg_bytes);
                ImageThumbnailResult {
                    success: true,
                    width,
                    height,
                    file_size,
                    data_url: Some(format!("data:image/jpeg;base64,{}", encoded)),
                    error: None,
                }
            }
            Err(err) => ImageThumbnailResult {
                success: false,
                width: 0,
                height: 0,
                file_size: 0,
                data_url: None,
                error: Some(err),
            },
        }
    })
    .await
    .map_err(|e| format!("Thumbnail worker failed: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::codecs::png::PngEncoder;
    use image::ImageEncoder;

    #[test]
    fn resizes_large_image_and_preserves_aspect_ratio() {
        let dir = std::env::temp_dir().join("solstice_img_thumb_test");
        let _ = fs::create_dir_all(&dir);
        let img_path = dir.join("sample.png");

        let buf = vec![120u8; 800 * 400 * 4];
        let mut png_bytes = Vec::new();
        PngEncoder::new(&mut png_bytes)
            .write_image(&buf, 800, 400, image::ExtendedColorType::Rgba8)
            .expect("png encode");
        fs::write(&img_path, &png_bytes).expect("write test png");

        let (jpeg, w, h, size) = build_thumbnail_jpeg(&img_path, 200).expect("thumb build");
        assert_eq!((w, h), (800, 400));
        assert!(size > 0);
        assert!(jpeg.starts_with(&[0xFF, 0xD8, 0xFF]));

        let decoded_thumb = image::load_from_memory(&jpeg).expect("decode generated jpeg");
        assert_eq!(decoded_thumb.dimensions(), (200, 100));
        let _ = fs::remove_dir_all(&dir);
    }
}
