use crate::pdf_annotation_store::atomic_write_file;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::{path::BaseDirectory, AppHandle, Manager};

fn tesseract_exe_name() -> &'static str {
    if cfg!(windows) {
        "tesseract.exe"
    } else {
        "tesseract"
    }
}

pub fn resolve_tesseract_binary(app: Option<&AppHandle>) -> PathBuf {
    let exe = tesseract_exe_name();
    let rel = Path::new("engines").join("tesseract").join("bin").join(exe);
    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.exists() {
                return path;
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.exists() {
                return nested;
            }
        }
    }
    let dev_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel);
    if dev_path.exists() {
        return dev_path;
    }
    PathBuf::from(exe)
}

pub fn resolve_bundled_tessdata_dir(app: Option<&AppHandle>) -> PathBuf {
    let rel = Path::new("engines").join("tesseract").join("tessdata");
    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.exists() {
                return path;
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.exists() {
                return nested;
            }
        }
    }
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel)
}

pub fn get_user_tessdata_dir(app: Option<&AppHandle>) -> Option<PathBuf> {
    let handle = app?;
    let dir = handle.path().app_data_dir().ok()?.join("tessdata");
    let _ = fs::create_dir_all(&dir);
    Some(dir)
}

fn collect_langs_in_dir(dir: &Path, out: &mut BTreeSet<String>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("traineddata") {
            if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                if stem != "osd" {
                    out.insert(stem.to_string());
                }
            }
        }
    }
}

pub fn list_installed_languages(app: Option<&AppHandle>) -> Vec<String> {
    let mut langs = BTreeSet::new();
    collect_langs_in_dir(&resolve_bundled_tessdata_dir(app), &mut langs);
    if let Some(user_dir) = get_user_tessdata_dir(app) {
        collect_langs_in_dir(&user_dir, &mut langs);
    }
    langs.into_iter().collect()
}

pub fn validate_lang_code(code: &str) -> Result<String, String> {
    let trimmed = code.trim();
    if trimmed.is_empty()
        || trimmed.len() > 16
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_lowercase() || c == '_')
    {
        return Err(format!("Invalid OCR language code: {}", code));
    }
    Ok(trimmed.to_string())
}

pub fn save_user_language_model(
    app: &AppHandle,
    code: &str,
    data: &[u8],
) -> Result<Vec<String>, String> {
    let safe_code = validate_lang_code(code)?;
    if data.len() < 1024 {
        return Err("Downloaded language model file is empty or invalid.".to_string());
    }
    let dir = get_user_tessdata_dir(Some(app))
        .ok_or_else(|| "Unable to resolve app data directory for OCR models.".to_string())?;
    let dest = dir.join(format!("{}.traineddata", safe_code));
    atomic_write_file(&dest, data)?;
    Ok(list_installed_languages(Some(app)))
}

/// Stages all requested `.traineddata` models into one directory so multi-language OCR works reliably.
pub fn prepare_tessdata_for_langs(
    app: Option<&AppHandle>,
    langs: &[String],
    job_tessdata: &Path,
) -> Result<PathBuf, String> {
    let bundled = resolve_bundled_tessdata_dir(app);
    let user_dir = get_user_tessdata_dir(app);

    let all_in_bundled = langs
        .iter()
        .all(|l| bundled.join(format!("{}.traineddata", l)).exists());
    if all_in_bundled {
        return Ok(bundled);
    }

    fs::create_dir_all(job_tessdata)
        .map_err(|e| format!("Failed to prepare OCR model folder: {}", e))?;

    let bundled_ttf = bundled.join("pdf.ttf");
    if bundled_ttf.exists() {
        let _ = fs::copy(&bundled_ttf, job_tessdata.join("pdf.ttf"));
    }

    for lang in langs {
        let file_name = format!("{}.traineddata", lang);
        let candidate_bundled = bundled.join(&file_name);
        let candidate_user = user_dir.as_ref().map(|d| d.join(&file_name));

        let src = if candidate_bundled.exists() {
            candidate_bundled
        } else if let Some(u) = candidate_user.filter(|p| p.exists()) {
            u
        } else {
            return Err(format!(
                "OCR language pack '{}' is not installed. Please download it first.",
                lang
            ));
        };

        let dest = job_tessdata.join(&file_name);
        fs::copy(&src, &dest)
            .map_err(|e| format!("Failed to stage language pack '{}': {}", lang, e))?;
    }

    Ok(job_tessdata.to_path_buf())
}

/// Runs Tesseract on a single image, outputting both `<out_prefix>.pdf` and `<out_prefix>.txt`.
pub fn ocr_image_to_pdf_and_text(
    app: Option<&AppHandle>,
    image_path: &Path,
    out_prefix: &Path,
    lang_arg: &str,
    dpi: u16,
    tessdata_dir: &Path,
) -> Result<(PathBuf, String), String> {
    let bin = resolve_tesseract_binary(app);
    let mut cmd = Command::new(&bin);
    cmd.arg(image_path)
        .arg(out_prefix)
        .arg("--tessdata-dir")
        .arg(tessdata_dir)
        .arg("-l")
        .arg(lang_arg)
        .arg("--dpi")
        .arg(dpi.to_string())
        .arg("-c")
        .arg("tessedit_create_pdf=1")
        .arg("-c")
        .arg("tessedit_create_txt=1")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd.output().map_err(|e| {
        format!(
            "Unable to start Tesseract OCR ({}): {}. Run `npm run setup:engines` if developing locally.",
            bin.display(),
            e
        )
    })?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let msg = stderr
            .lines()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Tesseract OCR failed.");
        return Err(msg.to_string());
    }

    let pdf_out = PathBuf::from(format!("{}.pdf", out_prefix.display()));
    let txt_out = PathBuf::from(format!("{}.txt", out_prefix.display()));
    let text = fs::read_to_string(&txt_out).unwrap_or_default();
    if !pdf_out.exists() {
        return Err("Tesseract completed without generating a searchable PDF page.".to_string());
    }
    Ok((pdf_out, text))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_eng_model_and_tesseract_binary_exist() {
        let langs = list_installed_languages(None);
        assert!(langs.contains(&"eng".to_string()));
        assert!(resolve_tesseract_binary(None).exists());
        assert!(validate_lang_code("eng").is_ok());
        assert!(validate_lang_code("../bad").is_err());

        let job = crate::qpdf_engine::QpdfJobDir::create().unwrap();
        let img_path = job.file("sample.png");
        let img = image::RgbImage::from_pixel(120, 40, image::Rgb([255, 255, 255]));
        img.save_with_format(&img_path, image::ImageFormat::Png).unwrap();
        let tessdata = resolve_bundled_tessdata_dir(None);
        let prefix = job.file("ocr_out");
        let (pdf_path, _text) =
            ocr_image_to_pdf_and_text(None, &img_path, &prefix, "eng", 150, &tessdata).unwrap();
        assert!(pdf_path.exists());
        assert!(fs::read(&pdf_path).unwrap().starts_with(b"%PDF-"));
    }
}
