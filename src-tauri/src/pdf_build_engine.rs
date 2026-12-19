use crate::pdf_engine::save_working_pdf;
use crate::pdf_writer::{serialize_images_pdf, PreparedImage};
use flate2::write::ZlibEncoder;
use flate2::Compression;
use image::{ColorType, ImageFormat, ImageReader};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::Path;
use tauri::AppHandle;

#[derive(Debug, Deserialize)]
pub struct NativeConvertImageInput {
    #[serde(rename = "filePath")]
    pub file_path: String,
}

#[derive(Debug, Deserialize)]
pub struct NativeConvertImagesPayload {
    pub images: Vec<NativeConvertImageInput>,
    #[serde(rename = "fitToPage")]
    pub fit_to_page: Option<String>,
    pub orientation: Option<String>,
    pub margin: Option<f64>,
    #[serde(rename = "defaultName")]
    pub default_name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct NativeConvertImagesResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "pageCount")]
    pub page_count: Option<usize>,
    #[serde(rename = "fileSize")]
    pub file_size: Option<usize>,
    pub error: Option<String>,
}

fn zlib_compress(raw: &[u8]) -> Result<Vec<u8>, String> {
    let mut enc = ZlibEncoder::new(Vec::new(), Compression::fast());
    enc.write_all(raw)
        .map_err(|e| format!("Failed to compress stream: {}", e))?;
    enc.finish()
        .map_err(|e| format!("Failed to finalize compressed stream: {}", e))
}

pub fn load_image_for_pdf(path: &Path) -> Result<PreparedImage, String> {
    let raw = fs::read(path).map_err(|e| format!("Failed to read {}: {}", path.display(), e))?;
    let reader = ImageReader::new(std::io::Cursor::new(&raw))
        .with_guessed_format()
        .map_err(|e| format!("Unrecognized image {}: {}", path.display(), e))?;

    let mut exif_orientation = image::metadata::Orientation::NoTransforms;
    if reader.format() == Some(ImageFormat::Jpeg) {
        let mut jpeg_info: Option<(u32, u32, bool)> = None;
        let info_reader = ImageReader::with_format(std::io::Cursor::new(&raw), ImageFormat::Jpeg);
        if let Ok(mut dec) = info_reader.into_decoder() {
            exif_orientation = image::ImageDecoder::orientation(&mut dec)
                .unwrap_or(image::metadata::Orientation::NoTransforms);
            let color = image::ImageDecoder::color_type(&dec);
            let (width, height) = image::ImageDecoder::dimensions(&dec);
            if exif_orientation == image::metadata::Orientation::NoTransforms
                && width > 0
                && height > 0
                && matches!(color, ColorType::Rgb8 | ColorType::L8)
            {
                jpeg_info = Some((width, height, color == ColorType::L8));
            }
        }
        if let Some((width, height, device_gray)) = jpeg_info {
            return Ok(PreparedImage::Jpeg {
                width,
                height,
                device_gray,
                raw,
            });
        }
    }

    let mut decoded = ImageReader::new(std::io::Cursor::new(&raw))
        .with_guessed_format()
        .map_err(|e| e.to_string())?
        .decode()
        .map_err(|e| format!("Failed to decode {}: {}", path.display(), e))?;
    if exif_orientation != image::metadata::Orientation::NoTransforms {
        decoded.apply_orientation(exif_orientation);
    }

    let width = decoded.width();
    let height = decoded.height();
    if width == 0 || height == 0 {
        return Err(format!("Empty image dimensions for {}", path.display()));
    }

    if decoded.color().has_alpha() {
        let rgba = decoded.to_rgba8();
        let px_count = (width as usize) * (height as usize);
        let mut rgb = Vec::with_capacity(px_count * 3);
        let mut alpha = Vec::with_capacity(px_count);
        let mut any_transparent = false;
        for px in rgba.pixels() {
            rgb.push(px[0]);
            rgb.push(px[1]);
            rgb.push(px[2]);
            alpha.push(px[3]);
            if px[3] < 255 {
                any_transparent = true;
            }
        }
        let rgb_zlib = zlib_compress(&rgb)?;
        let alpha_zlib = if any_transparent {
            Some(zlib_compress(&alpha)?)
        } else {
            None
        };
        Ok(PreparedImage::FlateRgb {
            width,
            height,
            rgb_zlib,
            alpha_zlib,
        })
    } else {
        let rgb = decoded.to_rgb8();
        let rgb_zlib = zlib_compress(rgb.as_raw())?;
        Ok(PreparedImage::FlateRgb {
            width,
            height,
            rgb_zlib,
            alpha_zlib: None,
        })
    }
}

#[tauri::command]
pub async fn pdf_convert_images_native(
    app: AppHandle,
    payload: NativeConvertImagesPayload,
) -> Result<NativeConvertImagesResult, String> {
    if payload.images.is_empty() {
        return Ok(NativeConvertImagesResult {
            success: false,
            file_path: None,
            file_name: None,
            page_count: None,
            file_size: None,
            error: Some("No image files provided.".to_string()),
        });
    }

    tauri::async_runtime::spawn_blocking(move || {
        let mut prepared = Vec::with_capacity(payload.images.len());
        for item in &payload.images {
            match load_image_for_pdf(Path::new(&item.file_path)) {
                Ok(img) => prepared.push(img),
                Err(e) => {
                    return NativeConvertImagesResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        page_count: None,
                        file_size: None,
                        error: Some(e),
                    };
                }
            }
        }

        let page_count = prepared.len();
        let fit_mode = payload.fit_to_page.as_deref().unwrap_or("a4-contain");
        let orientation = payload.orientation.as_deref().unwrap_or("auto");
        let margin = payload.margin.unwrap_or(18.0).max(0.0);
        let pdf_bytes = serialize_images_pdf(&prepared, fit_mode, orientation, margin);
        let file_size = pdf_bytes.len();
        let default_name = payload
            .default_name
            .unwrap_or_else(|| "Images_Document.pdf".to_string());

        match save_working_pdf(&app, None, Some(default_name), None, &pdf_bytes) {
            Ok((saved_path, saved_name)) => NativeConvertImagesResult {
                success: true,
                file_path: Some(saved_path),
                file_name: Some(saved_name),
                page_count: Some(page_count),
                file_size: Some(file_size),
                error: None,
            },
            Err(e) => NativeConvertImagesResult {
                success: false,
                file_path: None,
                file_name: None,
                page_count: None,
                file_size: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Native PDF builder failed: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_valid_pdf_with_alpha_smask_and_jpeg_passthrough() {
        let img1 = PreparedImage::Jpeg {
            width: 1000,
            height: 500,
            device_gray: false,
            raw: vec![0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10],
        };
        let img2 = PreparedImage::FlateRgb {
            width: 20,
            height: 20,
            rgb_zlib: vec![0x78, 0x9C, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01],
            alpha_zlib: Some(vec![0x78, 0x9C, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01]),
        };

        let bytes = serialize_images_pdf(&[img1, img2], "a4-contain", "auto", 18.0);
        let text = String::from_utf8_lossy(&bytes);
        assert!(text.starts_with("%PDF-1.4"));
        assert!(text.contains("/DCTDecode"));
        assert!(text.contains("/SMask"));
        assert!(text.contains("/Count 2"));
        assert!(text.trim_end().ends_with("%%EOF"));
    }
}
