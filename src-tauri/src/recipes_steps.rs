use crate::file_converter::{convert_image_file, normalize_image_format, ImageConvertOptions};
use crate::pdf_build_engine::load_image_for_pdf;
use crate::recipes_logo::{
    resolve_recipe_logo_path, save_stamped_png, stamp_logo_onto_rgba, StampLogoOptions,
};
use crate::pdf_writer::serialize_images_pdf;
use crate::pdfium_engine::{bind_pdfium, render_pdf_pages_for_ocr};
use crate::pdfium_to_docs::convert_pdf_bytes_to_html;
use crate::photo_ai_upscale::run_upscale_image_with_progress;
use crate::qpdf_engine::{
    compress_pdf_bytes, protect_pdf_bytes, run_qpdf, unlock_pdf_bytes, CompressionPreset,
    QpdfJobDir,
};
use crate::tesseract_engine::{ocr_image_to_pdf_and_text, prepare_tessdata_for_langs};
use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::ImageEncoder;
use pdfium_render::prelude::*;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::AppHandle;

#[derive(Clone)]
pub struct RecipeImageItem {
    pub path: PathBuf,
    pub orig_stem: String,
}

pub enum RecipeValue {
    Pdf { bytes: Vec<u8>, stem: String },
    Images { items: Vec<RecipeImageItem>, batch_stem: String },
    HtmlDoc { html: String, stem: String },
    PdfBatch { items: Vec<(Vec<u8>, String)> },
}

pub struct StepRunCtx<'a> {
    pub app: Option<&'a AppHandle>,
    pub cancel_flag: &'a Arc<AtomicBool>,
    pub on_progress: Arc<dyn Fn(f64, &str) + Send + Sync>,
}

fn check_canceled(cancel_flag: &Arc<AtomicBool>) -> Result<(), String> {
    if cancel_flag.load(Ordering::SeqCst) {
        Err("Canceled.".to_string())
    } else {
        Ok(())
    }
}

fn cfg_str<'a>(cfg: &'a Value, key: &str, default: &'a str) -> &'a str {
    cfg.get(key).and_then(|v| v.as_str()).unwrap_or(default)
}

fn cfg_u16(cfg: &Value, key: &str, default: u16) -> u16 {
    cfg.get(key)
        .and_then(|v| v.as_u64())
        .map(|n| n as u16)
        .unwrap_or(default)
}

fn cfg_i32(cfg: &Value, key: &str, default: i32) -> i32 {
    cfg.get(key)
        .and_then(|v| v.as_i64())
        .map(|n| n as i32)
        .unwrap_or(default)
}

fn cfg_bool(cfg: &Value, key: &str, default: bool) -> bool {
    cfg.get(key).and_then(|v| v.as_bool()).unwrap_or(default)
}

fn render_pdf_to_images(
    ctx: &StepRunCtx<'_>,
    pdf_bytes: &[u8],
    pdf_stem: &str,
    dpi: u16,
    format: &str,
    quality: u8,
    out_dir: &Path,
) -> Result<Vec<RecipeImageItem>, String> {
    let pdfium = bind_pdfium(ctx.app)?;
    let doc = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Could not open PDF: {:?}", e))?;
    let pages = doc.pages();
    let total = pages.len() as usize;
    if total == 0 {
        return Err("This PDF has no pages.".to_string());
    }

    let safe_dpi = dpi.clamp(72, 300) as f32;
    let use_png = format.eq_ignore_ascii_case("png");
    let mut out_files = Vec::with_capacity(total);

    for idx in 0..total {
        check_canceled(ctx.cancel_flag)?;
        let pct = ((idx as f64) / (total as f64)) * 100.0;
        (ctx.on_progress)(pct, &format!("Page {} of {}", idx + 1, total));

        let page = pages
            .get(idx as i32)
            .map_err(|e| format!("Failed reading page {}: {:?}", idx + 1, e))?;
        let w_pts = page.width().value.max(1.0);
        let h_pts = page.height().value.max(1.0);
        let scale = safe_dpi / 72.0;
        let max_dim = 4200.0_f32;
        let target_w = (w_pts * scale).min(max_dim).max(64.0).round() as i32;
        let target_h = (h_pts * scale).min(max_dim).max(64.0).round() as i32;

        let config = PdfRenderConfig::new()
            .set_target_width(target_w)
            .set_maximum_height(target_h)
            .render_form_data(true)
            .render_annotations(true);

        let bitmap = page
            .render_with_config(&config)
            .map_err(|e| format!("Failed rendering page {}: {:?}", idx + 1, e))?;
        let img = bitmap
            .as_image()
            .map_err(|e| format!("Failed converting page {} bitmap: {:?}", idx + 1, e))?;

        let ext = if use_png { "png" } else { "jpg" };
        let stem_name = format!("{}_p{:03}", pdf_stem, idx + 1);
        let out_path = out_dir.join(format!("page-{:04}.{}", idx + 1, ext));
        if use_png {
            img.to_rgb8()
                .save(&out_path)
                .map_err(|e| format!("Failed writing page {} PNG: {}", idx + 1, e))?;
        } else {
            let rgb = img.to_rgb8();
            let mut file = fs::File::create(&out_path)
                .map_err(|e| format!("Failed creating page {} JPG: {}", idx + 1, e))?;
            let mut enc = JpegEncoder::new_with_quality(&mut file, quality.clamp(60, 98));
            enc.encode_image(&rgb)
                .map_err(|e| format!("Failed encoding page {} JPG: {}", idx + 1, e))?;
        }
        out_files.push(RecipeImageItem {
            path: out_path,
            orig_stem: stem_name,
        });
    }

    Ok(out_files)
}

fn upscale_images_batch(
    ctx: &StepRunCtx<'_>,
    items: &[RecipeImageItem],
    engine: &str,
    scale: u32,
    denoise: i32,
    out_dir: &Path,
) -> Result<Vec<RecipeImageItem>, String> {
    if items.is_empty() {
        return Err("No images to upscale.".to_string());
    }
    fs::create_dir_all(out_dir).map_err(|e| format!("Failed creating upscale folder: {}", e))?;

    let total = items.len();
    let engine_label = if engine.starts_with("waifu2x") {
        "Waifu2x"
    } else {
        "Real-ESRGAN"
    };
    let mut results = Vec::with_capacity(total);

    for (idx, item) in items.iter().enumerate() {
        check_canceled(ctx.cancel_flag)?;
        let base_pct = (idx as f64 / total as f64) * 100.0;
        let label_prefix = if total > 1 {
            format!("Image {}/{} · {}", idx + 1, total, engine_label)
        } else {
            engine_label.to_string()
        };
        (ctx.on_progress)(base_pct, &format!("{} (loading)", label_prefix));

        let dyn_img = image::open(&item.path).map_err(|e| {
            format!(
                "Could not read image '{}': {}",
                item.path.file_name().and_then(|n| n.to_str()).unwrap_or("image"),
                e
            )
        })?;

        let parent_progress = Arc::clone(&ctx.on_progress);
        let prefix_clone = label_prefix.clone();
        let upscaled = run_upscale_image_with_progress(
            ctx.app,
            &dyn_img,
            engine,
            scale,
            denoise,
            ctx.cancel_flag,
            move |_stage, pct, _detail, _gpu| {
                let overall = ((idx as f64 + (pct.clamp(0.0, 100.0) / 100.0)) / total as f64) * 100.0;
                parent_progress(overall, &format!("{} {}%", prefix_clone, pct.round() as u32));
            },
        )?;

        check_canceled(ctx.cancel_flag)?;

        let (w, h) = upscaled.dimensions();
        let out_path = out_dir.join(format!("up_{:04}.png", idx + 1));
        let mut out_file =
            fs::File::create(&out_path).map_err(|e| format!("Failed creating upscaled PNG: {}", e))?;
        let encoder = PngEncoder::new_with_quality(
            &mut out_file,
            CompressionType::Fast,
            PngFilter::Sub,
        );
        encoder
            .write_image(upscaled.as_raw(), w, h, image::ExtendedColorType::Rgba8)
            .map_err(|e| format!("Failed encoding upscaled PNG: {}", e))?;

        results.push(RecipeImageItem {
            path: out_path,
            orig_stem: item.orig_stem.clone(),
        });
    }

    (ctx.on_progress)(100.0, &format!("Upscaled {} {}", total, if total == 1 { "image" } else { "images" }));
    Ok(results)
}

fn convert_images_batch(
    ctx: &StepRunCtx<'_>,
    items: &[RecipeImageItem],
    format: &str,
    quality: u8,
    max_dim: Option<u32>,
    out_dir: &Path,
) -> Result<Vec<RecipeImageItem>, String> {
    if items.is_empty() {
        return Err("No images to convert.".to_string());
    }
    fs::create_dir_all(out_dir).map_err(|e| format!("Failed creating convert folder: {}", e))?;

    let ext = normalize_image_format(format);
    let opts = ImageConvertOptions {
        format: ext.to_string(),
        quality: quality.clamp(60, 100),
        max_dim,
    };
    let total = items.len();
    let mut results = Vec::with_capacity(total);

    for (idx, item) in items.iter().enumerate() {
        check_canceled(ctx.cancel_flag)?;
        let pct = ((idx as f64) / (total as f64)) * 100.0;
        (ctx.on_progress)(
            pct,
            &format!("Converting {} of {} → {}", idx + 1, total, ext.to_uppercase()),
        );
        let out_path = out_dir.join(format!("conv_{:04}.{}", idx + 1, ext));
        convert_image_file(&item.path, &out_path, &opts)?;
        results.push(RecipeImageItem {
            path: out_path,
            orig_stem: item.orig_stem.clone(),
        });
    }

    (ctx.on_progress)(
        100.0,
        &format!(
            "Converted {} {} to {}",
            total,
            if total == 1 { "image" } else { "images" },
            ext.to_uppercase()
        ),
    );
    Ok(results)
}

fn stamp_logo_batch(
    ctx: &StepRunCtx<'_>,
    items: &[RecipeImageItem],
    logo_id: &str,
    opts: &StampLogoOptions,
    out_dir: &Path,
) -> Result<Vec<RecipeImageItem>, String> {
    if items.is_empty() {
        return Err("No images to stamp.".to_string());
    }
    let Some(app) = ctx.app else {
        return Err("Unable to access saved Recipe logos.".to_string());
    };
    let logo_path = resolve_recipe_logo_path(app, logo_id)?;
    let logo_img =
        image::open(&logo_path).map_err(|e| format!("Could not load saved logo image: {}", e))?;

    fs::create_dir_all(out_dir).map_err(|e| format!("Failed creating stamp folder: {}", e))?;

    let total = items.len();
    let mut resize_cache = std::collections::HashMap::new();
    let mut results = Vec::with_capacity(total);

    for (idx, item) in items.iter().enumerate() {
        check_canceled(ctx.cancel_flag)?;
        let pct = ((idx as f64) / (total as f64)) * 100.0;
        (ctx.on_progress)(pct, &format!("Stamping logo {} of {}", idx + 1, total));

        let mut base = image::open(&item.path)
            .map_err(|e| {
                format!(
                    "Could not read image '{}': {}",
                    item.path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("image"),
                    e
                )
            })?
            .to_rgba8();

        stamp_logo_onto_rgba(&mut base, &logo_img, opts, &mut resize_cache);
        let out_path = out_dir.join(format!("stamp_{:04}.png", idx + 1));
        save_stamped_png(&base, &out_path)?;

        results.push(RecipeImageItem {
            path: out_path,
            orig_stem: item.orig_stem.clone(),
        });
    }

    (ctx.on_progress)(
        100.0,
        &format!(
            "Stamped logo onto {} {}",
            total,
            if total == 1 { "image" } else { "images" }
        ),
    );
    Ok(results)
}

fn merge_pdfs_native(
    app: Option<&AppHandle>,
    items: &[(Vec<u8>, String)],
) -> Result<(Vec<u8>, String), String> {
    if items.is_empty() {
        return Err("No PDFs to merge.".to_string());
    }
    if items.len() == 1 {
        return Ok(items[0].clone());
    }
    let job = QpdfJobDir::create()?;
    let out_path = job.file("merged.pdf");
    let mut args = vec!["--empty".to_string(), "--pages".to_string()];
    for (idx, (bytes, _)) in items.iter().enumerate() {
        let p = job.file(&format!("in-{}.pdf", idx));
        fs::write(&p, bytes).map_err(|e| format!("Failed staging PDF {}: {}", idx + 1, e))?;
        args.push(p.to_string_lossy().to_string());
    }
    args.push("--".to_string());
    args.push(out_path.to_string_lossy().to_string());
    run_qpdf(app, &args)?;
    let merged = fs::read(&out_path).map_err(|e| format!("Failed reading merged PDF: {}", e))?;
    Ok((merged, items[0].1.clone()))
}

fn extract_pdf_pages_native(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
    page_spec: &str,
) -> Result<Vec<u8>, String> {
    let spec = page_spec.trim();
    if spec.is_empty() {
        return Ok(pdf_bytes.to_vec());
    }
    let qpdf_spec = if spec.eq_ignore_ascii_case("odd") {
        "1-z:odd".to_string()
    } else if spec.eq_ignore_ascii_case("even") {
        "1-z:even".to_string()
    } else {
        spec.replace(' ', "")
    };
    let job = QpdfJobDir::create()?;
    let in_path = job.file("in.pdf");
    let out_path = job.file("extracted.pdf");
    fs::write(&in_path, pdf_bytes).map_err(|e| e.to_string())?;
    let args = vec![
        "--empty".to_string(),
        "--pages".to_string(),
        in_path.to_string_lossy().to_string(),
        qpdf_spec,
        "--".to_string(),
        out_path.to_string_lossy().to_string(),
    ];
    run_qpdf(app, &args)?;
    fs::read(&out_path).map_err(|e| format!("Failed reading extracted pages: {}", e))
}

fn ocr_pdf_native(
    ctx: &StepRunCtx<'_>,
    pdf_bytes: &[u8],
    lang: &str,
    skip_text_pages: bool,
) -> Result<Vec<u8>, String> {
    let job = QpdfJobDir::create()?;
    let orig_path = job.file("orig.pdf");
    fs::write(&orig_path, pdf_bytes).map_err(|e| e.to_string())?;
    let render_dir = job.file("pages");
    fs::create_dir_all(&render_dir).map_err(|e| e.to_string())?;
    let tess_dir = job.file("tessdata");
    let langs: Vec<String> = lang
        .split('+')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    let lang_list = if langs.is_empty() {
        vec!["eng".to_string()]
    } else {
        langs
    };
    let staged_tess = prepare_tessdata_for_langs(ctx.app, &lang_list, &tess_dir)?;
    let lang_arg = lang_list.join("+");

    let rendered =
        render_pdf_pages_for_ocr(ctx.app, pdf_bytes, 220, skip_text_pages, &render_dir, |_, _| {})?;
    let total = rendered.len().max(1);
    let mut page_args = vec!["--empty".to_string(), "--pages".to_string()];

    for (idx, page) in rendered.into_iter().enumerate() {
        check_canceled(ctx.cancel_flag)?;
        let pct = ((idx as f64) / (total as f64)) * 100.0;
        (ctx.on_progress)(pct, &format!("OCR page {} of {}", idx + 1, total));
        if page.skipped_ocr {
            page_args.push(orig_path.to_string_lossy().to_string());
            page_args.push(page.page_number.to_string());
        } else if let Some(img_path) = page.image_path {
            let prefix = job.file(&format!("ocr-{}", page.page_number));
            let (ocr_pdf, _) = ocr_image_to_pdf_and_text(
                ctx.app,
                &img_path,
                &prefix,
                &lang_arg,
                page.effective_dpi,
                &staged_tess,
            )?;
            page_args.push(ocr_pdf.to_string_lossy().to_string());
        }
    }

    let out_path = job.file("searchable.pdf");
    page_args.push("--".to_string());
    page_args.push(out_path.to_string_lossy().to_string());
    run_qpdf(ctx.app, &page_args)?;
    fs::read(&out_path).map_err(|e| format!("Failed reading OCR PDF: {}", e))
}

/// Executes one processing node in a Recipe pipeline.
pub fn execute_recipe_step(
    ctx: &StepRunCtx<'_>,
    kind: &str,
    cfg: &Value,
    value: RecipeValue,
    work_dir: &Path,
) -> Result<RecipeValue, String> {
    check_canceled(ctx.cancel_flag)?;
    match kind {
        "photo_ai_upscale" => {
            let (items, batch_stem) = match value {
                RecipeValue::Images { items, batch_stem } => (items, batch_stem),
                _ => return Err("AI Upscale expects image files as input.".to_string()),
            };
            let engine = cfg_str(cfg, "engine", "realesrgan");
            let raw_scale = cfg_u16(cfg, "scale", 2) as u32;
            let scale = if engine.starts_with("waifu2x") {
                match raw_scale {
                    1 | 2 | 4 => raw_scale,
                    _ => 2,
                }
            } else if raw_scale == 4 {
                4
            } else {
                2
            };
            let denoise = cfg_i32(cfg, "denoise", 1).clamp(-1, 3);
            let up_dir = work_dir.join(format!("upscale-{}", batch_stem.len()));
            let out_items = upscale_images_batch(ctx, &items, engine, scale, denoise, &up_dir)?;
            Ok(RecipeValue::Images {
                items: out_items,
                batch_stem,
            })
        }
        "image_convert" => {
            let (items, batch_stem) = match value {
                RecipeValue::Images { items, batch_stem } => (items, batch_stem),
                _ => return Err("Convert & Resize expects image files as input.".to_string()),
            };
            let format = cfg_str(cfg, "format", "png");
            let quality = cfg_u16(cfg, "quality", 92).clamp(60, 100) as u8;
            let resize_mode = cfg_str(cfg, "resizeMode", "original");
            let max_dim = if resize_mode == "max" {
                Some((cfg_u16(cfg, "maxDim", 2048) as u32).clamp(128, 16384))
            } else {
                None
            };
            let conv_dir = work_dir.join(format!("convert-{}", batch_stem.len()));
            let out_items = convert_images_batch(ctx, &items, format, quality, max_dim, &conv_dir)?;
            Ok(RecipeValue::Images {
                items: out_items,
                batch_stem,
            })
        }
        "image_stamp_logo" => {
            let (items, batch_stem) = match value {
                RecipeValue::Images { items, batch_stem } => (items, batch_stem),
                _ => return Err("Stamp Logo expects image files as input.".to_string()),
            };
            let logo_id = cfg_str(cfg, "logoId", "").trim();
            if logo_id.is_empty() {
                return Err("Choose a logo image on the Stamp Logo step first.".to_string());
            }
            let size_percent = cfg
                .get("sizePercent")
                .and_then(|v| v.as_f64())
                .unwrap_or(15.0)
                .clamp(2.0, 70.0);
            let opacity = (cfg
                .get("opacity")
                .and_then(|v| v.as_f64())
                .unwrap_or(100.0)
                .clamp(5.0, 100.0))
                / 100.0;
            let opts = if cfg.get("anchorX").is_some() || cfg.get("offsetXPercent").is_some() {
                StampLogoOptions {
                    anchor_x: cfg_str(cfg, "anchorX", "right").to_string(),
                    anchor_y: cfg_str(cfg, "anchorY", "bottom").to_string(),
                    offset_x_percent: cfg
                        .get("offsetXPercent")
                        .and_then(|v| v.as_f64())
                        .unwrap_or(4.0)
                        .clamp(0.0, 100.0),
                    offset_y_percent: cfg
                        .get("offsetYPercent")
                        .and_then(|v| v.as_f64())
                        .unwrap_or(4.0)
                        .clamp(0.0, 100.0),
                    size_percent,
                    opacity,
                }
            } else {
                StampLogoOptions::from_legacy_anchor(
                    cfg_str(cfg, "anchor", "bottom-right"),
                    size_percent,
                    cfg.get("marginPercent")
                        .and_then(|v| v.as_f64())
                        .unwrap_or(4.0)
                        .clamp(0.0, 25.0),
                    opacity,
                )
            };
            let stamp_dir = work_dir.join(format!("stamp-{}", batch_stem.len()));
            let out_items = stamp_logo_batch(ctx, &items, logo_id, &opts, &stamp_dir)?;
            Ok(RecipeValue::Images {
                items: out_items,
                batch_stem,
            })
        }
        "pdf_to_images" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("PDF to Images expects a PDF input.".to_string()),
            };
            let dpi = cfg_u16(cfg, "dpi", 220);
            let format = cfg_str(cfg, "format", "jpg");
            let quality = cfg_u16(cfg, "quality", 92) as u8;
            let page_dir = work_dir.join(format!("pages-{}", stem.len()));
            let _ = fs::create_dir_all(&page_dir);
            let items = render_pdf_to_images(ctx, &bytes, &stem, dpi, format, quality, &page_dir)?;
            Ok(RecipeValue::Images {
                items,
                batch_stem: stem,
            })
        }
        "images_to_pdf" => {
            let (items, batch_stem) = match value {
                RecipeValue::Images { items, batch_stem } => (items, batch_stem),
                _ => return Err("Images to PDF expects images as input.".to_string()),
            };
            if items.is_empty() {
                return Err("No images to convert to PDF.".to_string());
            }
            let total = items.len();
            let mut prepared = Vec::with_capacity(total);
            for (idx, item) in items.iter().enumerate() {
                check_canceled(ctx.cancel_flag)?;
                (ctx.on_progress)(
                    (idx as f64 / total as f64) * 90.0,
                    &format!("Packing image {} of {}", idx + 1, total),
                );
                prepared.push(load_image_for_pdf(&item.path)?);
            }
            let fit_mode = cfg_str(cfg, "fitMode", "original");
            let margin = cfg.get("margin").and_then(|v| v.as_f64()).unwrap_or(0.0).max(0.0);
            let bytes = serialize_images_pdf(&prepared, fit_mode, "auto", margin);
            Ok(RecipeValue::Pdf {
                bytes,
                stem: batch_stem,
            })
        }
        "pdf_merge" => match value {
            RecipeValue::PdfBatch { items } => {
                let (bytes, stem) = merge_pdfs_native(ctx.app, &items)?;
                Ok(RecipeValue::Pdf { bytes, stem })
            }
            RecipeValue::Pdf { bytes, stem } => Ok(RecipeValue::Pdf { bytes, stem }),
            _ => Err("Merge PDFs expects PDF files as input.".to_string()),
        },
        "pdf_extract_pages" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("Extract Pages expects a PDF input.".to_string()),
            };
            let pages = cfg_str(cfg, "pages", "1-z");
            let out = extract_pdf_pages_native(ctx.app, &bytes, pages)?;
            Ok(RecipeValue::Pdf { bytes: out, stem })
        }
        "pdf_compress" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("Compress PDF expects a PDF input.".to_string()),
            };
            let preset = CompressionPreset::from_str(cfg_str(cfg, "preset", "balanced"));
            let (compressed, _) = compress_pdf_bytes(ctx.app, &bytes, preset)?;
            Ok(RecipeValue::Pdf {
                bytes: compressed,
                stem,
            })
        }
        "pdf_ocr" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("OCR PDF expects a PDF input.".to_string()),
            };
            let lang = cfg_str(cfg, "lang", "eng");
            let skip = cfg_bool(cfg, "skipTextPages", true);
            let searchable = ocr_pdf_native(ctx, &bytes, lang, skip)?;
            Ok(RecipeValue::Pdf {
                bytes: searchable,
                stem,
            })
        }
        "pdf_protect" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("Protect PDF expects a PDF input.".to_string()),
            };
            let password = cfg_str(cfg, "password", "");
            if password.is_empty() {
                return Err("Set a password on the Protect PDF node first.".to_string());
            }
            let allow_print = cfg_bool(cfg, "allowPrint", true);
            let allow_copy = cfg_bool(cfg, "allowCopy", false);
            let locked = protect_pdf_bytes(ctx.app, &bytes, password, None, allow_print, allow_copy)?;
            Ok(RecipeValue::Pdf {
                bytes: locked,
                stem,
            })
        }
        "pdf_unlock" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("Unlock PDF expects a PDF input.".to_string()),
            };
            let pw = cfg_str(cfg, "password", "");
            let unlocked = unlock_pdf_bytes(ctx.app, &bytes, if pw.is_empty() { None } else { Some(pw) })?;
            Ok(RecipeValue::Pdf {
                bytes: unlocked,
                stem,
            })
        }
        "pdf_to_docs" => {
            let (bytes, stem) = match value {
                RecipeValue::Pdf { bytes, stem } => (bytes, stem),
                _ => return Err("PDF to Doc expects a PDF input.".to_string()),
            };
            let out = convert_pdf_bytes_to_html(ctx.app, &bytes)?;
            Ok(RecipeValue::HtmlDoc {
                html: out.html,
                stem,
            })
        }
        other => Err(format!("Unsupported recipe step '{}'.", other)),
    }
}
