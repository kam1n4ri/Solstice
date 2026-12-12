use crate::pdf_writer::{serialize_exact_page_pdf, PreparedImage};
use crate::pdfium_engine::bind_pdfium;
use crate::qpdf_engine::{run_qpdf, QpdfJobDir};
use image::{codecs::jpeg::JpegEncoder, Rgb};
use pdfium_render::prelude::*;
use serde::Deserialize;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use tauri::AppHandle;

#[derive(Debug, Clone, Deserialize)]
pub struct PdfRedactBox {
    #[serde(rename = "pageNumber")]
    pub page_number: usize,
    #[serde(rename = "xRatio")]
    pub x_ratio: f32,
    #[serde(rename = "yRatio")]
    pub y_ratio: f32,
    #[serde(rename = "widthRatio")]
    pub width_ratio: f32,
    #[serde(rename = "heightRatio")]
    pub height_ratio: f32,
    #[serde(rename = "colorHex")]
    pub color_hex: Option<String>,
}

fn parse_rgb_hex(hex: Option<&str>) -> Rgb<u8> {
    let clean = hex.unwrap_or("#141416").trim().trim_start_matches('#');
    if clean.len() == 6 {
        if let (Ok(r), Ok(g), Ok(b)) = (
            u8::from_str_radix(&clean[0..2], 16),
            u8::from_str_radix(&clean[2..4], 16),
            u8::from_str_radix(&clean[4..6], 16),
        ) {
            return Rgb([r, g, b]);
        }
    }
    Rgb([20, 20, 22])
}

/// Permanently redacts marked regions by rasterizing only affected pages at 250 DPI,
/// painting solid redaction bars directly into pixels (destroying underlying text/objects),
/// and keeping unmarked pages as original crisp vector PDF pages via QPDF.
pub fn apply_permanent_redactions(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
    boxes: &[PdfRedactBox],
) -> Result<(Vec<u8>, usize), String> {
    if boxes.is_empty() {
        return Err("Draw at least one redaction box before applying.".to_string());
    }

    let mut by_page: HashMap<usize, Vec<&PdfRedactBox>> = HashMap::new();
    for item in boxes {
        if item.width_ratio > 0.001 && item.height_ratio > 0.001 {
            by_page.entry(item.page_number).or_default().push(item);
        }
    }
    if by_page.is_empty() {
        return Err("No valid redaction areas were provided.".to_string());
    }

    let pdfium = bind_pdfium(app)?;
    let document = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Failed to open PDF for redaction: {:?}", e))?;

    let total_pages = document.pages().len() as usize;
    if total_pages == 0 {
        return Err("This PDF has no pages to redact.".to_string());
    }

    let job = QpdfJobDir::create()?;
    let source_pdf = job.file("source.pdf");
    fs::write(&source_pdf, pdf_bytes).map_err(|e| format!("Failed to stage PDF: {}", e))?;

    let mut merged_pages: Vec<PathBuf> = Vec::with_capacity(total_pages);
    let mut redacted_page_count = 0usize;

    for (idx, page) in document.pages().iter().enumerate() {
        let page_num = idx + 1;
        let single_path = job.file(&format!("page_{:04}.pdf", page_num));

        let Some(page_boxes) = by_page.get(&page_num) else {
            // Preserve untouched pages verbatim as original vector PDF content
            run_qpdf(
                app,
                &[
                    source_pdf.to_string_lossy().to_string(),
                    "--pages".to_string(),
                    ".".to_string(),
                    page_num.to_string(),
                    "--".to_string(),
                    single_path.to_string_lossy().to_string(),
                ],
            )?;
            merged_pages.push(single_path);
            continue;
        };

        let page_w_pts = page.width().value.max(72.0) as f64;
        let page_h_pts = page.height().value.max(72.0) as f64;
        let target_w = ((page_w_pts / 72.0) * 250.0).round().clamp(600.0, 4200.0) as i32;

        let config = PdfRenderConfig::new()
            .set_target_width(target_w)
            .set_maximum_height(4800)
            .render_form_data(true)
            .render_annotations(true);
        let bitmap = page
            .render_with_config(&config)
            .map_err(|e| format!("Failed to render page {} for redaction: {:?}", page_num, e))?;

        let mut rgb = bitmap
            .as_image()
            .map_err(|e| format!("Failed to read rendered page {}: {:?}", page_num, e))?
            .into_rgb8();

        let img_w = rgb.width();
        let img_h = rgb.height();

        for b in page_boxes {
            let color = parse_rgb_hex(b.color_hex.as_deref());
            let x0 = (b.x_ratio.clamp(0.0, 1.0) * img_w as f32).floor() as u32;
            let y0 = (b.y_ratio.clamp(0.0, 1.0) * img_h as f32).floor() as u32;
            let x1 = ((b.x_ratio + b.width_ratio).clamp(0.0, 1.0) * img_w as f32).ceil() as u32;
            let y1 = ((b.y_ratio + b.height_ratio).clamp(0.0, 1.0) * img_h as f32).ceil() as u32;

            for py in y0.min(img_h)..y1.min(img_h) {
                for px in x0.min(img_w)..x1.min(img_w) {
                    rgb.put_pixel(px, py, color);
                }
            }
        }

        let mut jpeg_bytes = Vec::new();
        let mut enc = JpegEncoder::new_with_quality(&mut jpeg_bytes, 92);
        enc.encode(
            rgb.as_raw(),
            img_w,
            img_h,
            image::ExtendedColorType::Rgb8,
        )
        .map_err(|e| format!("Failed to encode redacted page {}: {}", page_num, e))?;

        let prepared = PreparedImage::Jpeg {
            width: img_w,
            height: img_h,
            device_gray: false,
            raw: jpeg_bytes,
        };
        let page_pdf = serialize_exact_page_pdf(&prepared, page_w_pts, page_h_pts);
        fs::write(&single_path, &page_pdf)
            .map_err(|e| format!("Failed to write redacted page {}: {}", page_num, e))?;
        merged_pages.push(single_path);
        redacted_page_count += 1;
    }

    let final_pdf = job.file("redacted.pdf");
    if merged_pages.len() == 1 {
        run_qpdf(
            app,
            &[
                merged_pages[0].to_string_lossy().to_string(),
                "--compress-streams=y".to_string(),
                "--object-streams=generate".to_string(),
                final_pdf.to_string_lossy().to_string(),
            ],
        )?;
    } else {
        let mut args = vec!["--empty".to_string(), "--pages".to_string()];
        for p in &merged_pages {
            args.push(p.to_string_lossy().to_string());
        }
        args.push("--".to_string());
        args.push("--compress-streams=y".to_string());
        args.push("--object-streams=generate".to_string());
        args.push(final_pdf.to_string_lossy().to_string());
        run_qpdf(app, &args)?;
    }

    let out = fs::read(&final_pdf).map_err(|e| format!("Failed to read redacted PDF: {}", e))?;
    Ok((out, redacted_page_count))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redaction_paints_pixels_and_preserves_page_count() {
        let img = PreparedImage::FlateRgb {
            width: 64,
            height: 64,
            rgb_zlib: {
                use std::io::Write;
                let mut enc =
                    flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
                enc.write_all(&vec![255u8; 64 * 64 * 3]).unwrap();
                enc.finish().unwrap()
            },
            alpha_zlib: None,
        };
        let pdf = crate::pdf_writer::serialize_images_pdf(&[img], "a4-contain", "portrait", 12.0);
        let boxes = vec![PdfRedactBox {
            page_number: 1,
            x_ratio: 0.2,
            y_ratio: 0.2,
            width_ratio: 0.5,
            height_ratio: 0.3,
            color_hex: Some("#000000".to_string()),
        }];
        let (out, count) = apply_permanent_redactions(None, &pdf, &boxes).unwrap();
        assert_eq!(count, 1);
        assert!(out.starts_with(b"%PDF-"));
        assert_eq!(crate::qpdf_engine::count_pdf_pages(None, &out), Some(1));
    }
}
