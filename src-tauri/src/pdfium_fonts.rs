use pdfium_render::prelude::*;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{path::BaseDirectory, AppHandle, Manager};

pub fn resolve_fonts_dir(app: Option<&AppHandle>) -> PathBuf {
    let rel = Path::new("engines").join("fonts");
    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.join("DejaVuSans.ttf").exists() {
                return path;
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.join("DejaVuSans.ttf").exists() {
                return nested;
            }
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            let sibling = parent.join(&rel);
            if sibling.join("DejaVuSans.ttf").exists() {
                return sibling;
            }
        }
    }
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel)
}

fn bundled_font_filename(family: &str, bold: bool, italic: bool) -> &'static str {
    match (family, bold, italic) {
        ("serif", true, true) => "DejaVuSerif-BoldItalic.ttf",
        ("serif", true, false) => "DejaVuSerif-Bold.ttf",
        ("serif", false, true) => "DejaVuSerif-Italic.ttf",
        ("serif", false, false) => "DejaVuSerif.ttf",
        ("mono", true, _) => "DejaVuSansMono-Bold.ttf",
        ("mono", false, _) => "DejaVuSansMono.ttf",
        (_, true, true) => "DejaVuSans-BoldOblique.ttf",
        (_, true, false) => "DejaVuSans-Bold.ttf",
        (_, false, true) => "DejaVuSans-Oblique.ttf",
        (_, false, false) => "DejaVuSans.ttf",
    }
}

pub fn select_builtin_font(family: &str, bold: bool, italic: bool) -> PdfFontBuiltin {
    match (family, bold, italic) {
        ("serif", true, true) => PdfFontBuiltin::TimesBoldItalic,
        ("serif", true, false) => PdfFontBuiltin::TimesBold,
        ("serif", false, true) => PdfFontBuiltin::TimesItalic,
        ("serif", false, false) => PdfFontBuiltin::TimesRoman,
        ("mono", true, true) => PdfFontBuiltin::CourierBoldOblique,
        ("mono", true, false) => PdfFontBuiltin::CourierBold,
        ("mono", false, true) => PdfFontBuiltin::CourierOblique,
        ("mono", false, false) => PdfFontBuiltin::Courier,
        (_, true, true) => PdfFontBuiltin::HelveticaBoldOblique,
        (_, true, false) => PdfFontBuiltin::HelveticaBold,
        (_, false, true) => PdfFontBuiltin::HelveticaOblique,
        (_, false, false) => PdfFontBuiltin::Helvetica,
    }
}

pub fn normalize_family(family: &str) -> &'static str {
    match family {
        "serif" => "serif",
        "mono" => "mono",
        _ => "sans",
    }
}

/// Loads bundled Unicode TrueType fonts on demand (CID Type2 for full Greek/Math/Currency support),
/// falling back cleanly to PDF built-in fonts if a TTF file is missing.
pub fn load_or_get_font_token(
    app: Option<&AppHandle>,
    document: &mut PdfDocument<'_>,
    cache: &mut HashMap<(&'static str, bool, bool), PdfFontToken>,
    family: &str,
    bold: bool,
    italic: bool,
) -> PdfFontToken {
    let fam = normalize_family(family);
    let key = (fam, bold, italic);
    if let Some(&tok) = cache.get(&key) {
        return tok;
    }

    let font_dir = resolve_fonts_dir(app);
    let font_path = font_dir.join(bundled_font_filename(fam, bold, italic));
    let token = fs::read(&font_path)
        .ok()
        .and_then(|bytes| document.fonts_mut().load_true_type_from_bytes(&bytes, true).ok())
        .unwrap_or_else(|| {
            document
                .fonts_mut()
                .new_built_in(select_builtin_font(fam, bold, italic))
        });

    cache.insert(key, token);
    token
}
