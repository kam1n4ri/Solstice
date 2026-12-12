use crate::pdfium_engine::bind_pdfium;
use crate::pdfium_text_helpers::{color_to_hex, is_weight_bold, page_base_box};
use crate::pdfium_to_docs_html::build_structured_html;
use base64::Engine;
use image::codecs::jpeg::JpegEncoder;
use pdfium_render::prelude::*;
use tauri::AppHandle;

pub struct PdfToDocsOutput {
    pub html: String,
    pub page_count: usize,
    pub block_count: usize,
    pub image_count: usize,
}

#[derive(Clone)]
pub struct DocLine {
    pub left: f32,
    pub right: f32,
    pub top: f32,
    pub bottom: f32,
    pub origin_y: f32,
    pub font_size: f32,
    pub bold: bool,
    pub italic: bool,
    pub color: String,
    pub text: String,
}

pub struct PageFigure {
    pub top: f32,
    pub data_url: String,
}

pub(crate) fn order_page_lines(mut lines: Vec<DocLine>, box_left: f32, box_w: f32) -> Vec<DocLine> {
    if lines.len() < 6 {
        lines.sort_by(|a, b| b.top.total_cmp(&a.top).then_with(|| a.left.total_cmp(&b.left)));
        return lines;
    }

    let mid = box_left + box_w * 0.5;
    let margin = box_w * 0.04;
    let mut left_col = Vec::new();
    let mut right_col = Vec::new();
    let mut spans = Vec::new();

    for l in &lines {
        if l.right <= mid + margin {
            left_col.push(l.clone());
        } else if l.left >= mid - margin {
            right_col.push(l.clone());
        } else {
            spans.push(l.clone());
        }
    }

    if left_col.len() >= 3 && right_col.len() >= 3 && spans.len() <= 3 {
        let sort_desc = |v: &mut Vec<DocLine>| {
            v.sort_by(|a, b| b.top.total_cmp(&a.top).then_with(|| a.left.total_cmp(&b.left)));
        };
        sort_desc(&mut spans);
        sort_desc(&mut left_col);
        sort_desc(&mut right_col);

        let col_top = left_col
            .first()
            .map(|l| l.top)
            .unwrap_or(0.0)
            .max(right_col.first().map(|l| l.top).unwrap_or(0.0));

        let mut ordered = Vec::with_capacity(lines.len());
        let (headers, footers): (Vec<_>, Vec<_>) = spans.into_iter().partition(|s| s.top >= col_top);
        ordered.extend(headers);
        ordered.extend(left_col);
        ordered.extend(right_col);
        ordered.extend(footers);
        return ordered;
    }

    // Strict total order: quantize baseline Y into 4pt rows so sorting is 100% transitive
    lines.sort_by(|a, b| {
        let row_a = (a.origin_y / 4.0).round() as i32;
        let row_b = (b.origin_y / 4.0).round() as i32;
        row_b
            .cmp(&row_a)
            .then_with(|| a.left.total_cmp(&b.left))
            .then_with(|| b.top.total_cmp(&a.top))
    });
    lines
}

fn extract_page_lines(page: &PdfPage<'_>) -> Vec<DocLine> {
    let Ok(text_page) = page.text() else {
        return Vec::new();
    };
    let mut lines: Vec<DocLine> = Vec::new();

    for seg in text_page.segments().iter() {
        let raw = seg.text();
        let trimmed = raw.replace(['\r', '\n'], " ");
        let clean = trimmed.trim();
        if clean.is_empty() {
            continue;
        }
        let b = seg.bounds();
        let (mut fs, mut bold, mut italic, mut color) =
            (11.5_f32, false, false, "#141416".to_string());
        let mut oy = b.bottom().value;

        if let Ok(chars) = seg.chars() {
            if let Some(ch) = chars
                .iter()
                .find(|c| c.unicode_char().map_or(false, |u| !u.is_whitespace()))
            {
                let s = ch.scaled_font_size().value;
                if s > 2.0 && s < 144.0 {
                    fs = s;
                }
                if let Ok(y) = ch.origin_y() {
                    oy = y.value;
                }
                let fname = ch.font_name();
                bold = is_weight_bold(ch.font_weight(), &fname);
                italic = ch.font_is_italic() || fname.to_ascii_lowercase().contains("italic");
                if let Ok(fc) = ch.fill_color() {
                    color = color_to_hex(fc);
                }
            }
        }

        let item = DocLine {
            left: b.left().value,
            right: b.right().value,
            top: b.top().value,
            bottom: b.bottom().value,
            origin_y: oy,
            font_size: fs,
            bold,
            italic,
            color,
            text: clean.to_string(),
        };

        if let Some(last) = lines.last_mut() {
            let max_h = (last.top - last.bottom).max(item.top - item.bottom).max(6.0);
            let same_y = (last.origin_y - item.origin_y).abs() <= max_h * 0.4;
            let gap = item.left - last.right;
            if same_y && gap >= -last.font_size * 0.4 && gap <= last.font_size * 1.4 {
                if !last.text.ends_with(' ') && gap > last.font_size * 0.14 {
                    last.text.push(' ');
                }
                last.text.push_str(&item.text);
                last.left = last.left.min(item.left);
                last.right = last.right.max(item.right);
                last.top = last.top.max(item.top);
                last.bottom = last.bottom.min(item.bottom);
                continue;
            }
        }
        lines.push(item);
    }

    lines
}

fn extract_page_figures(
    document: &PdfDocument<'_>,
    page: &PdfPage<'_>,
    box_w: f32,
) -> Vec<PageFigure> {
    let mut figures = Vec::new();
    for obj in page.objects().iter() {
        if obj.object_type() != PdfPageObjectType::Image {
            continue;
        }
        let Ok(bounds) = obj.bounds().map(|q| q.to_rect()) else { continue };
        let w_pts = bounds.right().value - bounds.left().value;
        let h_pts = bounds.top().value - bounds.bottom().value;
        if w_pts < 36.0 || h_pts < 28.0 || (w_pts > box_w * 0.96 && h_pts > 700.0) {
            continue;
        }
        let Some(img_obj) = obj.as_image_object() else { continue };
        let Ok(dyn_img) = img_obj.get_processed_image(document) else { continue };
        let resized = if dyn_img.width() > 960 {
            dyn_img.resize(960, 960, image::imageops::FilterType::Triangle)
        } else {
            dyn_img
        };
        let rgb = resized.to_rgb8();
        let mut buf = Vec::new();
        let mut enc = JpegEncoder::new_with_quality(&mut buf, 82);
        if enc
            .encode(rgb.as_raw(), rgb.width(), rgb.height(), image::ExtendedColorType::Rgb8)
            .is_ok()
        {
            let b64 = base64::engine::general_purpose::STANDARD.encode(&buf);
            figures.push(PageFigure {
                top: bounds.top().value,
                data_url: format!("data:image/jpeg;base64,{}", b64),
            });
        }
        if figures.len() >= 6 {
            break;
        }
    }
    figures.sort_by(|a, b| b.top.total_cmp(&a.top));
    figures
}

/// Converts a PDF into structured, flowing HTML (H1-H3, paragraphs, bold/italic/color, lists, figures).
pub fn convert_pdf_bytes_to_html(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
) -> Result<PdfToDocsOutput, String> {
    // Release the global PDFium mutex as soon as raw lines/figures are extracted
    let (total_pages, raw_pages, pages_figures, total_images) = {
        let pdfium = bind_pdfium(app)?;
        let document = pdfium
            .load_pdf_from_byte_slice(pdf_bytes, None)
            .map_err(|e| format!("Failed to open PDF for Docs conversion: {:?}", e))?;

        let total_pages = document.pages().len() as usize;
        if total_pages == 0 {
            return Err("This PDF has no pages to convert.".to_string());
        }

        let mut raw_pages = Vec::with_capacity(total_pages);
        let mut pages_figures = Vec::with_capacity(total_pages);
        let mut total_images = 0usize;

        for page in document.pages().iter() {
            let (bl, _, bw, _) = page_base_box(&page);
            let lines = extract_page_lines(&page);
            let figs = extract_page_figures(&document, &page, bw);
            total_images += figs.len();
            raw_pages.push((lines, bl, bw));
            pages_figures.push(figs);
        }

        (total_pages, raw_pages, pages_figures, total_images)
    };

    let pages_lines: Vec<Vec<DocLine>> = raw_pages
        .into_iter()
        .map(|(lines, bl, bw)| order_page_lines(lines, bl, bw))
        .collect();

    let (html, block_count) = build_structured_html(pages_lines, pages_figures);
    Ok(PdfToDocsOutput {
        html,
        page_count: total_pages,
        block_count,
        image_count: total_images,
    })
}
