use crate::pdfium_engine::bind_pdfium;
use crate::pdfium_text_helpers::{
    color_to_hex, detect_font_family, is_weight_bold, page_base_box, sample_bg_color, PdfLineRect,
};
pub use crate::pdfium_text_helpers::{PdfEditableTextBlock, PdfTextEditOperation};
use pdfium_render::prelude::*;
use tauri::AppHandle;

struct LineRun {
    left: f32,
    right: f32,
    top: f32,
    bottom: f32,
    origin_y: f32,
    text: String,
    font_size: f32,
    font_family: String,
    bold: bool,
    italic: bool,
    color: String,
}

struct ParagraphGroup {
    lines: Vec<LineRun>,
}

fn should_merge_on_same_line(prev: &LineRun, next: &LineRun) -> bool {
    let max_h = (prev.top - prev.bottom).max(next.top - next.bottom).max(6.0);
    let baseline_match = (prev.origin_y - next.origin_y).abs() <= max_h * 0.35;
    let vertical_match = (prev.top - next.top).abs() <= max_h * 0.45
        && (prev.bottom - next.bottom).abs() <= max_h * 0.55;
    if !baseline_match && !vertical_match {
        return false;
    }
    let gap = next.left - prev.right;
    let avg_fs = (prev.font_size + next.font_size) * 0.5;
    gap >= -avg_fs * 0.5 && gap <= avg_fs * 1.45 && (prev.font_size - next.font_size).abs() <= 2.2
}

fn starts_like_list_or_question(text: &str) -> bool {
    let t = text.trim_start();
    if t.starts_with('•')
        || t.starts_with('-')
        || t.starts_with('–')
        || t.starts_with('▪')
        || t.starts_with('*')
        || t.starts_with("Q.")
        || t.starts_with("Q ")
    {
        return true;
    }
    let bytes = t.as_bytes();
    // Matches "1.", "12)", "(a)", "(1)", "A."
    if bytes.len() >= 2 && bytes[0].is_ascii_digit() {
        let mut i = 0;
        while i < bytes.len() && bytes[i].is_ascii_digit() {
            i += 1;
        }
        if i < bytes.len() && (bytes[i] == b'.' || bytes[i] == b')') {
            return true;
        }
    }
    if bytes.len() >= 3 && bytes[0] == b'(' && bytes[1].is_ascii_alphanumeric() && bytes[2] == b')'
    {
        return true;
    }
    false
}

fn should_join_into_paragraph(group: &ParagraphGroup, next: &LineRun) -> bool {
    let Some(prev) = group.lines.last() else {
        return false;
    };
    if starts_like_list_or_question(&next.text) {
        return false;
    }
    if prev.font_family != next.font_family
        || prev.bold != next.bold
        || prev.italic != next.italic
        || prev.color != next.color
        || (prev.font_size - next.font_size).abs() > 1.5
    {
        return false;
    }

    // Next line must sit cleanly below prev line with normal prose line spacing
    let avg_fs = (prev.font_size + next.font_size) * 0.5;
    let baseline_drop = prev.origin_y - next.origin_y;
    if baseline_drop < avg_fs * 0.85 || baseline_drop > avg_fs * 1.85 {
        return false;
    }

    // Must align in the same horizontal column (avoid merging side-by-side columns)
    let left_aligned = (prev.left - next.left).abs() <= avg_fs * 1.6;
    let overlap_l = prev.left.max(next.left);
    let overlap_r = prev.right.min(next.right);
    let min_w = (prev.right - prev.left).min(next.right - next.left).max(1.0);
    let horiz_overlap = (overlap_r - overlap_l).max(0.0) / min_w;

    // Don't merge after a very short standalone line (like a subheading or label)
    let prev_w = (prev.right - prev.left).max(1.0);
    let next_w = (next.right - next.left).max(1.0);
    if prev_w < avg_fs * 6.0 && next_w > prev_w * 2.2 {
        return false;
    }

    left_aligned || horiz_overlap >= 0.45
}

fn to_line_rect(l: &LineRun, box_left: f32, box_bottom: f32, box_w: f32, box_h: f32) -> PdfLineRect {
    PdfLineRect {
        x_ratio: ((l.left - box_left) / box_w).clamp(0.0, 1.0),
        y_ratio: ((box_bottom + box_h - l.top) / box_h).clamp(0.0, 1.0),
        width_ratio: ((l.right - l.left) / box_w).clamp(0.008, 1.0),
        height_ratio: ((l.top - l.bottom) / box_h).clamp(0.006, 1.0),
    }
}

/// Inspects a single PDF page via native PDFium and returns clickable paragraph/line blocks
/// with exact PDF baseline offsets, detected line spacing, and per-line tight rects.
pub fn inspect_page_text_blocks(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
    page_number: usize,
) -> Result<Vec<PdfEditableTextBlock>, String> {
    if page_number == 0 {
        return Err("Page number must be >= 1.".to_string());
    }
    let pdfium = bind_pdfium(app)?;
    let document = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Failed to open PDF for text inspection: {:?}", e))?;

    let pages = document.pages();
    let idx = (page_number - 1) as i32;
    if idx < 0 || idx >= pages.len() {
        return Err(format!("Page {} is out of range.", page_number));
    }

    let page = pages
        .get(idx)
        .map_err(|e| format!("Failed to load page {}: {:?}", page_number, e))?;
    let (box_left, box_bottom, box_w, box_h) = page_base_box(&page);
    let page_rot_deg = page
        .rotation()
        .map(|r| r.as_degrees().round() as i32)
        .unwrap_or(0);

    let thumb_rgb = page
        .render_with_config(
            &PdfRenderConfig::new()
                .set_target_width(240)
                .render_form_data(false)
                .render_annotations(false),
        )
        .ok()
        .and_then(|bmp| bmp.as_image().ok())
        .map(|img| img.into_rgb8());

    let text_page = page
        .text()
        .map_err(|e| format!("Failed to extract page text: {:?}", e))?;

    let mut raw_lines: Vec<LineRun> = Vec::new();
    for seg in text_page.segments().iter() {
        let raw_text = seg.text();
        if raw_text.trim().is_empty() {
            continue;
        }
        let b = seg.bounds();
        let (mut font_size, mut font_family, mut bold, mut italic, mut color) =
            (12.0_f32, "sans".to_string(), false, false, "#141416".to_string());
        let mut origin_y = b.bottom().value + (b.top().value - b.bottom().value) * 0.2;

        if let Ok(chars) = seg.chars() {
            if let Some(ch) = chars
                .iter()
                .find(|c| c.unicode_char().map_or(false, |u| !u.is_whitespace()))
            {
                let fs = ch.scaled_font_size().value;
                if fs > 2.0 && fs < 144.0 {
                    font_size = fs;
                }
                if let Ok(oy) = ch.origin_y() {
                    origin_y = oy.value;
                }
                let fname = ch.font_name();
                font_family = detect_font_family(&ch, &fname);
                bold = is_weight_bold(ch.font_weight(), &fname);
                italic = ch.font_is_italic()
                    || fname.to_ascii_lowercase().contains("italic")
                    || fname.to_ascii_lowercase().contains("oblique");
                if let Ok(fc) = ch.fill_color() {
                    color = color_to_hex(fc);
                }
            }
        }

        let item = LineRun {
            left: b.left().value,
            right: b.right().value,
            top: b.top().value,
            bottom: b.bottom().value,
            origin_y,
            text: raw_text.replace(['\r', '\n'], " ").trim().to_string(),
            font_size,
            font_family,
            bold,
            italic,
            color,
        };

        if let Some(last) = raw_lines.last_mut() {
            if should_merge_on_same_line(last, &item) {
                if !last.text.ends_with(' ') && !item.text.starts_with(' ') {
                    if item.left - last.right > last.font_size * 0.14 {
                        last.text.push(' ');
                    }
                }
                last.text.push_str(&item.text);
                last.left = last.left.min(item.left);
                last.right = last.right.max(item.right);
                last.top = last.top.max(item.top);
                last.bottom = last.bottom.min(item.bottom);
                continue;
            }
        }
        raw_lines.push(item);
    }

    // Group continuous prose lines into natural editable paragraph blocks
    let mut groups: Vec<ParagraphGroup> = Vec::new();
    for line in raw_lines {
        if let Some(last_group) = groups.last_mut() {
            if should_join_into_paragraph(last_group, &line) {
                last_group.lines.push(line);
                continue;
            }
        }
        groups.push(ParagraphGroup { lines: vec![line] });
    }

    Ok(groups
        .into_iter()
        .enumerate()
        .map(|(i, group)| {
            let first = &group.lines[0];
            let left = group.lines.iter().map(|l| l.left).fold(f32::INFINITY, f32::min);
            let right = group.lines.iter().map(|l| l.right).fold(f32::NEG_INFINITY, f32::max);
            let top = group.lines.iter().map(|l| l.top).fold(f32::NEG_INFINITY, f32::max);
            let bottom = group.lines.iter().map(|l| l.bottom).fold(f32::INFINITY, f32::min);

            let line_rects: Vec<PdfLineRect> = group
                .lines
                .iter()
                .map(|l| to_line_rect(l, box_left, box_bottom, box_w, box_h))
                .collect();

            let x_ratio = ((left - box_left) / box_w).clamp(0.0, 1.0);
            let y_ratio = ((box_bottom + box_h - top) / box_h).clamp(0.0, 1.0);
            let width_ratio = ((right - left) / box_w).clamp(0.01, 1.0);
            let height_ratio = ((top - bottom) / box_h).clamp(0.008, 1.0);

            let baseline_offset_ratio =
                ((first.top - first.origin_y) / first.font_size.max(4.0)).clamp(0.65, 1.15);

            let line_height_ratio = if group.lines.len() >= 2 {
                let mut gaps: Vec<f32> = group
                    .lines
                    .windows(2)
                    .map(|w| (w[0].origin_y - w[1].origin_y) / first.font_size.max(4.0))
                    .filter(|g| *g >= 0.9 && *g <= 2.2)
                    .collect();
                gaps.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
                gaps.get(gaps.len() / 2).copied().unwrap_or(1.24)
            } else {
                1.24
            };

            let para_w = (right - left).max(1.0);
            let mut joined = String::new();
            for (idx, line) in group.lines.iter().enumerate() {
                if idx > 0 {
                    let prev = &group.lines[idx - 1];
                    let prev_short = (prev.right - prev.left) < para_w * 0.72;
                    joined.push(if prev_short { '\n' } else { ' ' });
                }
                joined.push_str(&line.text);
            }

            let bg_color = sample_bg_color(
                thumb_rgb.as_ref(),
                x_ratio,
                y_ratio,
                width_ratio,
                height_ratio,
                page_rot_deg,
            );

            PdfEditableTextBlock {
                id: format!("p{}:b{}", page_number, i),
                page_number,
                x_ratio,
                y_ratio,
                width_ratio,
                height_ratio,
                baseline_offset_ratio: (baseline_offset_ratio * 100.0).round() / 100.0,
                line_height_ratio: (line_height_ratio * 100.0).round() / 100.0,
                line_rects,
                text: joined,
                font_size: (first.font_size * 10.0).round() / 10.0,
                font_family: first.font_family.clone(),
                bold: first.bold,
                italic: first.italic,
                color: first.color.clone(),
                bg_color,
            }
        })
        .collect())
}
