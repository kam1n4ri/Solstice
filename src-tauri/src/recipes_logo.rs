use base64::Engine as _;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView, ImageEncoder, RgbaImage};
use serde::Serialize;
use std::collections::{HashMap, VecDeque};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::AppHandle;

use crate::photo_ai_models::list_model_statuses;
use crate::photo_ai_rembg::{apply_matte_to_cutout, predict_alpha_matte};
use crate::photo_engine::atomic_write_bytes;
use crate::recipes_io::{expand_input_paths, is_image_path};
use crate::recipes_store::get_solstice_recipes_dir;

#[derive(Debug, Clone, Serialize)]
pub struct RecipeSampleImageInfo {
    #[serde(rename = "previewDataUrl")]
    pub preview_data_url: String,
    pub width: u32,
    pub height: u32,
    #[serde(rename = "fileName")]
    pub file_name: String,
    #[serde(rename = "imageCount")]
    pub image_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct RecipeLogoInfo {
    #[serde(rename = "logoId")]
    pub logo_id: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    pub width: u32,
    pub height: u32,
    #[serde(rename = "hasTransparency")]
    pub has_transparency: bool,
    #[serde(rename = "previewDataUrl")]
    pub preview_data_url: String,
    #[serde(rename = "bgMethod")]
    pub bg_method: Option<String>,
}

#[derive(Debug, Clone)]
pub struct StampLogoOptions {
    pub anchor_x: String,      // "left" | "center" | "right"
    pub anchor_y: String,      // "top" | "center" | "bottom"
    pub offset_x_percent: f64, // % of image shorter edge from anchor_x edge (0..=100)
    pub offset_y_percent: f64, // % of image shorter edge from anchor_y edge (0..=100)
    pub size_percent: f64,     // 2..=70 (% of image shorter edge)
    pub opacity: f64,          // 0.05..=1.0
}

impl StampLogoOptions {
    /// Builds options from either new independent edge offsets or legacy single `anchor` + `marginPercent`.
    pub fn from_legacy_anchor(
        anchor: &str,
        size_percent: f64,
        margin_percent: f64,
        opacity: f64,
    ) -> Self {
        let anchor_x = if anchor.ends_with("left") {
            "left"
        } else if anchor.ends_with("right") {
            "right"
        } else {
            "center"
        };
        let anchor_y = if anchor.starts_with("top") {
            "top"
        } else if anchor.starts_with("bottom") {
            "bottom"
        } else {
            "center"
        };
        Self {
            anchor_x: anchor_x.to_string(),
            anchor_y: anchor_y.to_string(),
            offset_x_percent: if anchor_x == "center" { 0.0 } else { margin_percent },
            offset_y_percent: if anchor_y == "center" { 0.0 } else { margin_percent },
            size_percent,
            opacity,
        }
    }
}

pub fn get_recipe_logos_dir(app: &AppHandle) -> PathBuf {
    let dir = get_solstice_recipes_dir(app).join(".logos");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn sanitize_logo_id(raw: &str) -> Result<String, String> {
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    if cleaned.is_empty() || cleaned.len() > 96 || cleaned != raw {
        return Err("Invalid logo identifier.".to_string());
    }
    Ok(cleaned)
}

pub fn resolve_recipe_logo_path(app: &AppHandle, logo_id: &str) -> Result<PathBuf, String> {
    let safe = sanitize_logo_id(logo_id)?;
    let path = get_recipe_logos_dir(app).join(format!("{}.png", safe));
    if !path.is_file() {
        return Err("Saved logo file could not be found. Please pick your logo again.".to_string());
    }
    Ok(path)
}

fn has_any_transparency(rgba: &RgbaImage) -> bool {
    rgba.as_raw().chunks_exact(4).any(|px| px[3] < 250)
}

fn encode_fast_png(rgba: &RgbaImage) -> Result<Vec<u8>, String> {
    let (w, h) = rgba.dimensions();
    let mut buf = Vec::new();
    let enc = PngEncoder::new_with_quality(&mut buf, CompressionType::Fast, PngFilter::Sub);
    if !has_any_transparency(rgba) {
        let raw = rgba.as_raw();
        let mut rgb = Vec::with_capacity((raw.len() / 4) * 3);
        for px in raw.chunks_exact(4) {
            rgb.push(px[0]);
            rgb.push(px[1]);
            rgb.push(px[2]);
        }
        enc.write_image(&rgb, w, h, image::ExtendedColorType::Rgb8)
            .map_err(|e| format!("Failed encoding PNG: {}", e))?;
    } else {
        enc.write_image(rgba.as_raw(), w, h, image::ExtendedColorType::Rgba8)
            .map_err(|e| format!("Failed encoding PNG: {}", e))?;
    }
    Ok(buf)
}

fn build_preview_data_url(rgba: &RgbaImage) -> Result<String, String> {
    let (w, h) = rgba.dimensions();
    let thumb = if w > 256 || h > 256 {
        DynamicImage::ImageRgba8(rgba.clone())
            .resize(256, 256, FilterType::Triangle)
            .to_rgba8()
    } else {
        rgba.clone()
    };
    let png_bytes = encode_fast_png(&thumb)?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(&png_bytes);
    Ok(format!("data:image/png;base64,{}", b64))
}

fn generate_logo_id(prefix: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{}_{:x}_{}", prefix, nanos, std::process::id())
}

pub fn import_logo_from_path(app: &AppHandle, src_path: &Path) -> Result<RecipeLogoInfo, String> {
    let decoded = image::open(src_path)
        .map_err(|e| format!("Could not read selected logo image: {}", e))?
        .to_rgba8();
    let (width, height) = decoded.dimensions();
    if width == 0 || height == 0 {
        return Err("Selected logo image is empty.".to_string());
    }
    let logo_id = generate_logo_id("logo");
    let dest = get_recipe_logos_dir(app).join(format!("{}.png", logo_id));
    let png_bytes = encode_fast_png(&decoded)?;
    atomic_write_bytes(&dest, &png_bytes)?;

    let file_name = src_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("logo.png")
        .to_string();

    Ok(RecipeLogoInfo {
        logo_id,
        file_name,
        width,
        height,
        has_transparency: has_any_transparency(&decoded),
        preview_data_url: build_preview_data_url(&decoded)?,
        bg_method: None,
    })
}

pub fn read_saved_logo_info(
    app: &AppHandle,
    logo_id: &str,
    fallback_name: &str,
) -> Result<RecipeLogoInfo, String> {
    let path = resolve_recipe_logo_path(app, logo_id)?;
    let decoded = image::open(&path)
        .map_err(|e| format!("Could not read saved logo: {}", e))?
        .to_rgba8();
    let (width, height) = decoded.dimensions();
    Ok(RecipeLogoInfo {
        logo_id: logo_id.to_string(),
        file_name: if fallback_name.trim().is_empty() {
            "logo.png".to_string()
        } else {
            fallback_name.to_string()
        },
        width,
        height,
        has_transparency: has_any_transparency(&decoded),
        preview_data_url: build_preview_data_url(&decoded)?,
        bg_method: None,
    })
}

/// Instant edge-connected solid background removal with soft anti-aliased edge feathering.
pub fn remove_solid_backdrop(src: &RgbaImage) -> RgbaImage {
    let (w, h) = src.dimensions();
    if w < 2 || h < 2 {
        return src.clone();
    }
    let corners = [
        src.get_pixel(0, 0).0,
        src.get_pixel(w - 1, 0).0,
        src.get_pixel(0, h - 1).0,
        src.get_pixel(w - 1, h - 1).0,
    ];
    let bg = [
        (corners.iter().map(|c| c[0] as u32).sum::<u32>() / 4) as i32,
        (corners.iter().map(|c| c[1] as u32).sum::<u32>() / 4) as i32,
        (corners.iter().map(|c| c[2] as u32).sum::<u32>() / 4) as i32,
    ];

    let color_dist = |p: [u8; 4]| -> f32 {
        let dr = p[0] as i32 - bg[0];
        let dg = p[1] as i32 - bg[1];
        let db = p[2] as i32 - bg[2];
        ((dr * dr + dg * dg + db * db) as f32).sqrt()
    };

    let hard_thresh = 34.0_f32;
    let soft_thresh = 72.0_f32;
    let total = (w as usize) * (h as usize);
    let mut visited = vec![false; total];
    let mut bg_mask = vec![false; total];
    let mut queue = VecDeque::new();

    let try_push = |x: u32, y: u32, visited: &mut [bool], queue: &mut VecDeque<(u32, u32)>| {
        let idx = (y as usize) * (w as usize) + (x as usize);
        if visited[idx] {
            return;
        }
        let px = src.get_pixel(x, y).0;
        if px[3] < 20 || color_dist(px) <= hard_thresh {
            visited[idx] = true;
            queue.push_back((x, y));
        }
    };

    for x in 0..w {
        try_push(x, 0, &mut visited, &mut queue);
        try_push(x, h - 1, &mut visited, &mut queue);
    }
    for y in 0..h {
        try_push(0, y, &mut visited, &mut queue);
        try_push(w - 1, y, &mut visited, &mut queue);
    }

    while let Some((x, y)) = queue.pop_front() {
        let idx = (y as usize) * (w as usize) + (x as usize);
        bg_mask[idx] = true;
        if x > 0 {
            try_push(x - 1, y, &mut visited, &mut queue);
        }
        if x + 1 < w {
            try_push(x + 1, y, &mut visited, &mut queue);
        }
        if y > 0 {
            try_push(x, y - 1, &mut visited, &mut queue);
        }
        if y + 1 < h {
            try_push(x, y + 1, &mut visited, &mut queue);
        }
    }

    let mut out = src.clone();
    for y in 0..h {
        for x in 0..w {
            let idx = (y as usize) * (w as usize) + (x as usize);
            if bg_mask[idx] {
                out.get_pixel_mut(x, y).0[3] = 0;
                continue;
            }
            // Feather 1-2px border pixels adjacent to removed background for clean anti-aliased edges
            let touches_bg = (x > 0 && bg_mask[idx - 1])
                || (x + 1 < w && bg_mask[idx + 1])
                || (y > 0 && bg_mask[idx - w as usize])
                || (y + 1 < h && bg_mask[idx + w as usize]);
            if touches_bg {
                let px = out.get_pixel_mut(x, y);
                let d = color_dist(px.0);
                if d < soft_thresh {
                    let factor = ((d - hard_thresh) / (soft_thresh - hard_thresh)).clamp(0.0, 1.0);
                    px.0[3] = ((px.0[3] as f32) * factor).round() as u8;
                }
            }
        }
    }
    out
}

/// Removes background from a saved recipe logo (uses installed BiRefNet AI if available, otherwise instant solid-backdrop removal).
pub fn remove_saved_logo_background(
    app: &AppHandle,
    logo_id: &str,
    file_name: &str,
) -> Result<RecipeLogoInfo, String> {
    let src_path = resolve_recipe_logo_path(app, logo_id)?;
    let decoded = image::open(&src_path).map_err(|e| format!("Could not read saved logo: {}", e))?;

    let installed_model = list_model_statuses(app)
        .into_iter()
        .find(|m| m.installed && m.kind == "rembg")
        .map(|m| m.id);

    let (cutout, method) = if let Some(model_id) = installed_model {
        let cancel = Arc::new(AtomicBool::new(false));
        match predict_alpha_matte(app, &decoded, &model_id, &cancel) {
            Ok(matte) => (apply_matte_to_cutout(&decoded, &matte), "ai".to_string()),
            Err(_) => (remove_solid_backdrop(&decoded.to_rgba8()), "solid".to_string()),
        }
    } else {
        (remove_solid_backdrop(&decoded.to_rgba8()), "solid".to_string())
    };

    let (width, height) = cutout.dimensions();
    let new_id = generate_logo_id("logo_cut");
    let dest = get_recipe_logos_dir(app).join(format!("{}.png", new_id));
    let png_bytes = encode_fast_png(&cutout)?;
    atomic_write_bytes(&dest, &png_bytes)?;

    Ok(RecipeLogoInfo {
        logo_id: new_id,
        file_name: file_name.to_string(),
        width,
        height,
        has_transparency: has_any_transparency(&cutout),
        preview_data_url: build_preview_data_url(&cutout)?,
        bg_method: Some(method),
    })
}

/// Reads the first image from selected files/folders as a fast preview data URL for visual logo placement.
pub fn build_sample_image_preview(input_paths: &[String]) -> Result<Option<RecipeSampleImageInfo>, String> {
    let (expanded, _) = expand_input_paths(input_paths);
    let images: Vec<PathBuf> = expanded.into_iter().filter(|p| is_image_path(p)).collect();
    let Some(first) = images.first() else {
        return Ok(None);
    };
    let decoded = image::open(first)
        .map_err(|e| format!("Could not read preview image: {}", e))?;
    let (width, height) = decoded.dimensions();
    let resized = if width > 1400 || height > 1400 {
        decoded.resize(1400, 1400, FilterType::Triangle)
    } else {
        decoded
    };
    let rgb = resized.to_rgb8();
    let mut jpg_buf = Vec::new();
    let mut cursor = std::io::Cursor::new(&mut jpg_buf);
    let enc = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, 88);
    enc.write_image(
        rgb.as_raw(),
        rgb.width(),
        rgb.height(),
        image::ExtendedColorType::Rgb8,
    )
    .map_err(|e| format!("Failed encoding preview image: {}", e))?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(&jpg_buf);
    let file_name = first
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("image")
        .to_string();

    Ok(Some(RecipeSampleImageInfo {
        preview_data_url: format!("data:image/jpeg;base64,{}", b64),
        width,
        height,
        file_name,
        image_count: images.len(),
    }))
}

fn compute_stamp_geometry(
    base_w: u32,
    base_h: u32,
    logo_w: u32,
    logo_h: u32,
    opts: &StampLogoOptions,
) -> (u32, u32, u32, u32) {
    let short_edge = base_w.min(base_h).max(1) as f64;
    let desired_long = (short_edge * (opts.size_percent.clamp(2.0, 70.0) / 100.0)).max(10.0);
    let logo_long = logo_w.max(logo_h).max(1) as f64;
    let mut scale = desired_long / logo_long;
    if (logo_w as f64 * scale) > base_w as f64 {
        scale = base_w as f64 / logo_w.max(1) as f64;
    }
    if (logo_h as f64 * scale) > base_h as f64 {
        scale = base_h as f64 / logo_h.max(1) as f64;
    }

    let draw_w = ((logo_w as f64 * scale).round() as u32).clamp(1, base_w);
    let draw_h = ((logo_h as f64 * scale).round() as u32).clamp(1, base_h);

    let ox = (short_edge * (opts.offset_x_percent.clamp(0.0, 100.0) / 100.0)).round() as u32;
    let oy = (short_edge * (opts.offset_y_percent.clamp(0.0, 100.0) / 100.0)).round() as u32;
    let max_x = base_w.saturating_sub(draw_w);
    let max_y = base_h.saturating_sub(draw_h);

    let x = match opts.anchor_x.as_str() {
        "left" => ox.min(max_x),
        "center" => max_x / 2,
        _ => max_x.saturating_sub(ox),
    };
    let y = match opts.anchor_y.as_str() {
        "top" => oy.min(max_y),
        "center" => max_y / 2,
        _ => max_y.saturating_sub(oy),
    };

    (x, y, draw_w, draw_h)
}

/// Alpha-composites a logo over `base` cleanly (Porter-Duff source-over) using an optional resize cache for batches.
pub fn stamp_logo_onto_rgba(
    base: &mut RgbaImage,
    logo_orig: &DynamicImage,
    opts: &StampLogoOptions,
    resize_cache: &mut HashMap<(u32, u32), RgbaImage>,
) {
    let (base_w, base_h) = base.dimensions();
    let (logo_w, logo_h) = logo_orig.dimensions();
    let (dst_x, dst_y, draw_w, draw_h) = compute_stamp_geometry(base_w, base_h, logo_w, logo_h, opts);

    let scaled = resize_cache.entry((draw_w, draw_h)).or_insert_with(|| {
        if draw_w == logo_w && draw_h == logo_h {
            logo_orig.to_rgba8()
        } else {
            logo_orig
                .resize_exact(draw_w, draw_h, FilterType::Lanczos3)
                .to_rgba8()
        }
    });

    let opacity = opts.opacity.clamp(0.05, 1.0) as f32;
    for ly in 0..draw_h {
        let by = dst_y + ly;
        if by >= base_h {
            continue;
        }
        for lx in 0..draw_w {
            let bx = dst_x + lx;
            if bx >= base_w {
                continue;
            }
            let src_px = scaled.get_pixel(lx, ly).0;
            let sa = (src_px[3] as f32 / 255.0) * opacity;
            if sa <= 0.001 {
                continue;
            }
            let dst_px = base.get_pixel_mut(bx, by);
            let da = dst_px.0[3] as f32 / 255.0;
            let out_a = sa + da * (1.0 - sa);
            if out_a <= 0.0001 {
                continue;
            }
            for c in 0..3 {
                let s = src_px[c] as f32;
                let d = dst_px.0[c] as f32;
                let blended = (s * sa + d * da * (1.0 - sa)) / out_a;
                dst_px.0[c] = blended.round().clamp(0.0, 255.0) as u8;
            }
            dst_px.0[3] = (out_a * 255.0).round().clamp(0.0, 255.0) as u8;
        }
    }
}

pub fn save_stamped_png(rgba: &RgbaImage, dest_path: &Path) -> Result<(), String> {
    let bytes = encode_fast_png(rgba)?;
    atomic_write_bytes(dest_path, &bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stamps_logo_proportionally_and_blends_alpha_cleanly() {
        let mut base = RgbaImage::from_pixel(400, 200, image::Rgba([20, 40, 80, 255]));
        let mut logo = RgbaImage::from_pixel(100, 50, image::Rgba([255, 255, 255, 255]));
        logo.put_pixel(0, 0, image::Rgba([255, 0, 0, 0]));
        let logo_dyn = DynamicImage::ImageRgba8(logo);
        let opts = StampLogoOptions {
            anchor_x: "right".to_string(),
            anchor_y: "bottom".to_string(),
            offset_x_percent: 5.0,
            offset_y_percent: 2.5,
            size_percent: 20.0,
            opacity: 0.5,
        };
        let mut cache = HashMap::new();
        stamp_logo_onto_rgba(&mut base, &logo_dyn, &opts, &mut cache);

        // Short edge = 200, size 20% = 40px wide x 20px tall, ox=10px, oy=5px -> x=350..390, y=175..195
        assert_eq!(base.get_pixel(10, 10).0, [20, 40, 80, 255]);
        let stamped = base.get_pixel(370, 185).0;
        assert!(stamped[0] > 120 && stamped[0] < 150, "expected 50% white blend, got {:?}", stamped);
        assert_eq!(stamped[3], 255);
    }

    #[test]
    fn removes_solid_white_background_cleanly() {
        let mut img = RgbaImage::from_pixel(40, 40, image::Rgba([255, 255, 255, 255]));
        for y in 12..28 {
            for x in 12..28 {
                img.put_pixel(x, y, image::Rgba([30, 60, 180, 255]));
            }
        }
        let cleaned = remove_solid_backdrop(&img);
        assert_eq!(cleaned.get_pixel(0, 0).0[3], 0);
        assert_eq!(cleaned.get_pixel(20, 20).0[3], 255);
    }
}
