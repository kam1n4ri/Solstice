use pdfium_render::prelude::*;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, OnceLock};
use tauri::{path::BaseDirectory, AppHandle, Manager};

static PDFIUM_INSTANCE: OnceLock<Result<Mutex<Pdfium>, String>> = OnceLock::new();

pub struct RenderedOcrPage {
    pub page_number: usize,
    pub image_path: Option<PathBuf>,
    pub existing_text: String,
    pub skipped_ocr: bool,
    pub effective_dpi: u16,
}

fn pdfium_lib_name() -> &'static str {
    if cfg!(windows) {
        "pdfium.dll"
    } else if cfg!(target_os = "macos") {
        "libpdfium.dylib"
    } else {
        "libpdfium.so"
    }
}

pub fn resolve_pdfium_dir(app: Option<&AppHandle>) -> PathBuf {
    let rel = Path::new("engines").join("pdfium");
    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.join(pdfium_lib_name()).exists() {
                return path;
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.join(pdfium_lib_name()).exists() {
                return nested;
            }
        }
    }
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel)
}

pub fn bind_pdfium(app: Option<&AppHandle>) -> Result<MutexGuard<'static, Pdfium>, String> {
    let init_res = PDFIUM_INSTANCE.get_or_init(|| {
        let dir = resolve_pdfium_dir(app);
        let lib_path = Pdfium::pdfium_platform_library_name_at_path(&dir);
        let bindings = Pdfium::bind_to_library(lib_path)
            .or_else(|_| Pdfium::bind_to_system_library())
            .map_err(|e| {
                format!(
                    "Unable to load PDFium engine ({}): {:?}. Run `npm run setup:engines` if developing locally.",
                    dir.display(),
                    e
                )
            })?;
        Ok(Mutex::new(Pdfium::new(bindings)))
    });

    match init_res {
        Ok(mutex) => mutex
            .lock()
            .map_err(|_| "PDFium engine lock poisoned.".to_string()),
        Err(msg) => Err(msg.clone()),
    }
}

/// Renders PDF pages into PNG files for OCR, optionally skipping pages that already have text.
pub fn render_pdf_pages_for_ocr<F>(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
    dpi: u16,
    skip_text_pages: bool,
    out_dir: &Path,
    mut on_page_ready: F,
) -> Result<Vec<RenderedOcrPage>, String>
where
    F: FnMut(usize, usize),
{
    let pdfium = bind_pdfium(app)?;
    let document = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Failed to open PDF with PDFium: {:?}", e))?;

    let pages = document.pages();
    let total_pages = pages.len() as usize;
    if total_pages == 0 {
        return Err("This PDF has no pages to scan.".to_string());
    }

    let clamped_dpi = dpi.clamp(120, 350) as f32;
    let mut rendered = Vec::with_capacity(total_pages);

    for (idx, page) in pages.iter().enumerate() {
        let page_num = idx + 1;
        on_page_ready(page_num, total_pages);

        if skip_text_pages {
            if let Ok(text_page) = page.text() {
                let existing = text_page.all().trim().to_string();
                let meaningful_chars = existing.chars().filter(|c| !c.is_whitespace()).count();
                if meaningful_chars >= 24 {
                    rendered.push(RenderedOcrPage {
                        page_number: page_num,
                        image_path: None,
                        existing_text: existing,
                        skipped_ocr: true,
                        effective_dpi: dpi,
                    });
                    continue;
                }
            }
        }

        let width_pts = page.width().value.max(72.0);
        let target_width = ((width_pts / 72.0) * clamped_dpi).round().clamp(400.0, 4200.0) as i32;

        let config = PdfRenderConfig::new()
            .set_target_width(target_width)
            .set_maximum_height(4800)
            .render_form_data(true)
            .render_annotations(true);

        let bitmap = page
            .render_with_config(&config)
            .map_err(|e| format!("Failed to render page {}: {:?}", page_num, e))?;

        let rendered_rgb = bitmap
            .as_image()
            .map_err(|e| format!("Failed to extract image from page {}: {:?}", page_num, e))?
            .into_rgb8();
        let actual_w = rendered_rgb.width() as f32;
        let effective_dpi = ((actual_w / (width_pts / 72.0)).round() as u16).clamp(72, 600);

        let png_path = out_dir.join(format!("page_{:04}.png", page_num));
        rendered_rgb
            .save_with_format(&png_path, image::ImageFormat::Png)
            .map_err(|e| format!("Failed to save rendered page {}: {}", page_num, e))?;

        rendered.push(RenderedOcrPage {
            page_number: page_num,
            image_path: Some(png_path),
            existing_text: String::new(),
            skipped_ocr: false,
            effective_dpi,
        });
    }

    Ok(rendered)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pdfium_binds_and_renders_sample_page() {
        let img = crate::pdf_writer::PreparedImage::FlateRgb {
            width: 32,
            height: 32,
            rgb_zlib: {
                use std::io::Write;
                let mut enc =
                    flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
                enc.write_all(&vec![255u8; 32 * 32 * 3]).unwrap();
                enc.finish().unwrap()
            },
            alpha_zlib: None,
        };
        let pdf = crate::pdf_writer::serialize_images_pdf(&[img], "a4-contain", "portrait", 12.0);
        let dir = std::env::temp_dir().join("solstice-pdfium-test");
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        let pages = render_pdf_pages_for_ocr(None, &pdf, 150, false, &dir, |_, _| {}).unwrap();
        assert_eq!(pages.len(), 1);
        assert!(pages[0].image_path.as_ref().unwrap().exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
