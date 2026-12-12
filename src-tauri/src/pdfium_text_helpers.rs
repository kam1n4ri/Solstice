use image::RgbImage;
use pdfium_render::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PdfLineRect {
    #[serde(rename = "xRatio")]
    pub x_ratio: f32,
    #[serde(rename = "yRatio")]
    pub y_ratio: f32,
    #[serde(rename = "widthRatio")]
    pub width_ratio: f32,
    #[serde(rename = "heightRatio")]
    pub height_ratio: f32,
}

#[derive(Debug, Clone, Serialize)]
pub struct PdfEditableTextBlock {
    pub id: String,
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
    #[serde(rename = "baselineOffsetRatio")]
    pub baseline_offset_ratio: f32,
    #[serde(rename = "lineHeightRatio")]
    pub line_height_ratio: f32,
    #[serde(rename = "lineRects")]
    pub line_rects: Vec<PdfLineRect>,
    pub text: String,
    #[serde(rename = "fontSize")]
    pub font_size: f32,
    #[serde(rename = "fontFamily")]
    pub font_family: String,
    pub bold: bool,
    pub italic: bool,
    pub color: String,
    #[serde(rename = "bgColor")]
    pub bg_color: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PdfTextEditOperation {
    pub id: String,
    #[serde(rename = "pageNumber")]
    pub page_number: usize,
    #[serde(rename = "origXRatio")]
    pub orig_x_ratio: f32,
    #[serde(rename = "origYRatio")]
    pub orig_y_ratio: f32,
    #[serde(rename = "origWidthRatio")]
    pub orig_width_ratio: f32,
    #[serde(rename = "origHeightRatio")]
    pub orig_height_ratio: f32,
    #[serde(rename = "origLineRects", default)]
    pub orig_line_rects: Vec<PdfLineRect>,
    #[serde(rename = "xRatio")]
    pub x_ratio: f32,
    #[serde(rename = "yRatio")]
    pub y_ratio: f32,
    #[serde(rename = "widthRatio")]
    pub width_ratio: f32,
    #[serde(rename = "heightRatio")]
    pub height_ratio: f32,
    #[serde(rename = "baselineOffsetRatio", default)]
    pub baseline_offset_ratio: Option<f32>,
    #[serde(rename = "lineHeightRatio", default)]
    pub line_height_ratio: Option<f32>,
    #[serde(rename = "origText")]
    pub orig_text: String,
    #[serde(rename = "newText")]
    pub new_text: String,
    #[serde(rename = "fontSize")]
    pub font_size: f32,
    #[serde(rename = "fontFamily")]
    pub font_family: String,
    pub bold: bool,
    pub italic: bool,
    pub color: String,
    #[serde(rename = "bgColor")]
    pub bg_color: String,
}

pub fn page_base_box(page: &PdfPage<'_>) -> (f32, f32, f32, f32) {
    let rect = page
        .boundaries()
        .crop()
        .or_else(|_| page.boundaries().media())
        .map(|b| b.bounds)
        .unwrap_or_else(|_| {
            PdfRect::new_from_values(0.0, 0.0, page.height().value, page.width().value)
        });
    let left = rect.left().value;
    let bottom = rect.bottom().value;
    let width = (rect.right().value - left).max(1.0);
    let height = (rect.top().value - bottom).max(1.0);
    (left, bottom, width, height)
}

pub fn is_weight_bold(weight: Option<PdfFontWeight>, font_name: &str) -> bool {
    let by_weight = matches!(
        weight,
        Some(
            PdfFontWeight::Weight600
                | PdfFontWeight::Weight700Bold
                | PdfFontWeight::Weight800
                | PdfFontWeight::Weight900
        )
    ) || matches!(weight, Some(PdfFontWeight::Custom(v)) if v >= 600);
    if by_weight {
        return true;
    }
    let lower = font_name.to_ascii_lowercase();
    lower.contains("bold")
        || lower.contains("semibold")
        || lower.contains("demi")
        || lower.contains("heavy")
        || lower.contains("black")
}

pub fn detect_font_family(ch: &PdfPageTextChar<'_>, font_name: &str) -> String {
    let lower = font_name.to_ascii_lowercase();
    if ch.font_is_fixed_pitch()
        || lower.contains("mono")
        || lower.contains("courier")
        || lower.contains("consolas")
        || lower.contains("menlo")
    {
        return "mono".to_string();
    }
    if ch.font_is_serif()
        || lower.contains("times")
        || lower.contains("serif")
        || lower.contains("georgia")
        || lower.contains("garamond")
    {
        return "serif".to_string();
    }
    "sans".to_string()
}

pub fn color_to_hex(c: PdfColor) -> String {
    format!("#{:02x}{:02x}{:02x}", c.red(), c.green(), c.blue())
}

pub fn parse_pdf_color(hex: &str, fallback: PdfColor) -> PdfColor {
    let clean = hex.trim().trim_start_matches('#');
    if clean.len() == 6 {
        if let (Ok(r), Ok(g), Ok(b)) = (
            u8::from_str_radix(&clean[0..2], 16),
            u8::from_str_radix(&clean[2..4], 16),
            u8::from_str_radix(&clean[4..6], 16),
        ) {
            return PdfColor::new(r, g, b, 255);
        }
    }
    fallback
}

fn map_point_rotation(x: f32, y: f32, rot_deg: i32) -> (f32, f32) {
    match ((rot_deg % 360) + 360) % 360 {
        90 => (1.0 - y, x),
        180 => (1.0 - x, 1.0 - y),
        270 => (y, 1.0 - x),
        _ => (x, y),
    }
}

/// Samples a clean perimeter ring just outside the text box and takes the upper-quartile luma
/// so paper color or tinted cells match cleanly without picking up dark glyph edges or gridlines.
pub fn sample_bg_color(
    img: Option<&RgbImage>,
    x_ratio: f32,
    y_ratio: f32,
    w_ratio: f32,
    h_ratio: f32,
    page_rot_deg: i32,
) -> String {
    let Some(img) = img else {
        return "#ffffff".to_string();
    };
    let iw = img.width() as f32;
    let ih = img.height() as f32;
    if iw < 4.0 || ih < 4.0 {
        return "#ffffff".to_string();
    }

    let pad = 0.005;
    let probe_points = [
        ((x_ratio - pad).clamp(0.0, 1.0), (y_ratio - pad).clamp(0.0, 1.0)),
        ((x_ratio + w_ratio * 0.25).clamp(0.0, 1.0), (y_ratio - pad).clamp(0.0, 1.0)),
        ((x_ratio + w_ratio * 0.5).clamp(0.0, 1.0), (y_ratio - pad).clamp(0.0, 1.0)),
        ((x_ratio + w_ratio * 0.75).clamp(0.0, 1.0), (y_ratio - pad).clamp(0.0, 1.0)),
        ((x_ratio + w_ratio + pad).clamp(0.0, 1.0), (y_ratio - pad).clamp(0.0, 1.0)),
        ((x_ratio - pad).clamp(0.0, 1.0), (y_ratio + h_ratio + pad).clamp(0.0, 1.0)),
        ((x_ratio + w_ratio * 0.5).clamp(0.0, 1.0), (y_ratio + h_ratio + pad).clamp(0.0, 1.0)),
        ((x_ratio + w_ratio + pad).clamp(0.0, 1.0), (y_ratio + h_ratio + pad).clamp(0.0, 1.0)),
    ];

    let mut samples: Vec<(u32, [u8; 3])> = probe_points
        .into_iter()
        .map(|(bx, by)| {
            let (rx, ry) = map_point_rotation(bx, by, page_rot_deg);
            let px = (rx * (iw - 1.0)).round().clamp(0.0, iw - 1.0) as u32;
            let py = (ry * (ih - 1.0)).round().clamp(0.0, ih - 1.0) as u32;
            let p = img.get_pixel(px, py).0;
            let luma = (p[0] as u32) * 3 + (p[1] as u32) * 6 + (p[2] as u32);
            (luma, p)
        })
        .collect();
    samples.sort_by_key(|(luma, _)| *luma);

    // Pick 75th percentile (avoids dark ink/border outliers while preserving tinted backgrounds)
    let pick = samples.get((samples.len() * 3) / 4).or_else(|| samples.last());
    pick.map(|(_, [r, g, b])| format!("#{:02x}{:02x}{:02x}", r, g, b))
        .unwrap_or_else(|| "#ffffff".to_string())
}

pub fn wrap_text_lines(text: &str, max_width_pts: f32, font_size: f32) -> Vec<String> {
    let approx_char_w = (font_size * 0.54).max(2.0);
    let max_chars = ((max_width_pts / approx_char_w).floor() as usize).max(4);
    let mut lines = Vec::new();

    for paragraph in text.replace('\r', "").split('\n') {
        let trimmed_end = paragraph.trim_end();
        if trimmed_end.is_empty() {
            lines.push(String::new());
            continue;
        }
        let mut current = String::new();
        for word in trimmed_end.split(' ') {
            if current.is_empty() {
                current.push_str(word);
            } else if current.chars().count() + 1 + word.chars().count() <= max_chars {
                current.push(' ');
                current.push_str(word);
            } else {
                lines.push(current);
                current = word.to_string();
            }
        }
        lines.push(current);
    }
    if lines.is_empty() {
        lines.push(String::new());
    }
    lines
}
