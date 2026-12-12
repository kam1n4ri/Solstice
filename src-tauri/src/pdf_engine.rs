use crate::pdf_annotation_store::{atomic_write_file, migrate_editor_state};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Manager};

const WORKING_COPY_MAP_FILE: &str = "pdf-working-copies.json";
static WORKING_COPY_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

pub fn engine_lock() -> &'static Mutex<()> {
    WORKING_COPY_LOCK.get_or_init(|| Mutex::new(()))
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FileRecord {
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
}

pub fn get_solstice_pdf_dir(app: &AppHandle) -> PathBuf {
    let docs = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let pdf_dir = docs.join("Solstice").join("PDFs");
    let _ = fs::create_dir_all(&pdf_dir);
    pdf_dir
}

fn get_working_copy_map_path(app: &AppHandle) -> PathBuf {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| get_solstice_pdf_dir(app));
    let _ = fs::create_dir_all(&data_dir);
    data_dir.join(WORKING_COPY_MAP_FILE)
}

fn load_working_copy_map(app: &AppHandle) -> HashMap<String, String> {
    let map_path = get_working_copy_map_path(app);
    if let Ok(content) = fs::read_to_string(&map_path) {
        if let Ok(map) = serde_json::from_str(&content) {
            return map;
        }
    }
    HashMap::new()
}

fn save_working_copy_map(app: &AppHandle, map: &HashMap<String, String>) -> Result<(), String> {
    let map_path = get_working_copy_map_path(app);
    let content = serde_json::to_string_pretty(map)
        .map_err(|e| format!("Failed to serialize PDF working copy map: {}", e))?;
    atomic_write_file(&map_path, content.as_bytes())
}

fn strip_verbatim_prefix(p: &Path) -> PathBuf {
    let s = p.to_string_lossy();
    if let Some(stripped) = s.strip_prefix(r"\\?\") {
        PathBuf::from(stripped)
    } else {
        p.to_path_buf()
    }
}

fn normalize_lexical(path: &Path) -> PathBuf {
    use std::path::Component;
    let mut out = PathBuf::new();
    for comp in strip_verbatim_prefix(path).components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other.as_os_str()),
        }
    }
    out
}

pub fn normalize_path(p: &Path) -> String {
    p.canonicalize()
        .unwrap_or_else(|_| normalize_lexical(p))
        .to_string_lossy()
        .to_string()
}

pub fn is_inside_dir(path: &Path, dir: &Path) -> bool {
    let norm_dir = normalize_lexical(&dir.canonicalize().unwrap_or_else(|_| dir.to_path_buf()));
    let norm_path = if path.exists() {
        normalize_lexical(&path.canonicalize().unwrap_or_else(|_| path.to_path_buf()))
    } else {
        normalize_lexical(path)
    };
    norm_path.starts_with(&norm_dir)
}

fn sanitize_pdf_title(raw: &str) -> String {
    let cleaned: String = raw
        .trim_end_matches(".pdf")
        .trim_end_matches(".PDF")
        .chars()
        .map(|c| match c {
            '/' | '\\' | '?' | '%' | '*' | ':' | '|' | '"' | '<' | '>' | '\0' => '-',
            other => other,
        })
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        "Document".to_string()
    } else {
        trimmed.to_string()
    }
}

/// Ensures an external PDF is isolated in ~/Documents/Solstice/PDFs/ without duplicating mapped files.
pub fn ensure_working_copy(app: &AppHandle, source_path_str: &str) -> Result<PathBuf, String> {
    let _guard = engine_lock().lock().map_err(|_| "Working copy lock poisoned".to_string())?;
    ensure_working_copy_locked(app, source_path_str)
}

fn ensure_working_copy_locked(app: &AppHandle, source_path_str: &str) -> Result<PathBuf, String> {
    let source_path = PathBuf::from(source_path_str);
    if !source_path.exists() {
        return Err(format!("Source PDF file does not exist: {}", source_path_str));
    }

    let solstice_dir = get_solstice_pdf_dir(app);
    if is_inside_dir(&source_path, &solstice_dir) {
        return Ok(source_path);
    }

    let norm_source = normalize_path(&source_path);
    let mut map = load_working_copy_map(app);
    if let Some(existing_working_path_str) = map.get(&norm_source) {
        let existing_path = PathBuf::from(existing_working_path_str);
        if existing_path.exists() {
            return Ok(existing_path);
        }
    }

    let file_stem = source_path
        .file_stem()
        .and_then(|s| s.to_str())
        .map(sanitize_pdf_title)
        .unwrap_or_else(|| "Document".to_string());
    let ext = source_path
        .extension()
        .and_then(|e| e.to_str())
        .filter(|e| e.eq_ignore_ascii_case("pdf"))
        .unwrap_or("pdf");

    let mut target_path = solstice_dir.join(format!("{}.{}", file_stem, ext));
    let mut counter = 1;
    while target_path.exists() {
        target_path = solstice_dir.join(format!("{}-{}.{}", file_stem, counter, ext));
        counter += 1;
    }

    fs::copy(&source_path, &target_path)
        .map_err(|e| format!("Failed to copy PDF to working copy directory: {}", e))?;

    map.insert(norm_source, normalize_path(&target_path));
    save_working_copy_map(app, &map)?;

    Ok(target_path)
}

pub fn save_working_pdf(
    app: &AppHandle,
    file_path: Option<String>,
    file_name: Option<String>,
    title: Option<String>,
    data: &[u8],
) -> Result<(String, String), String> {
    let _guard = engine_lock().lock().map_err(|_| "Working copy lock poisoned".to_string())?;
    let solstice_dir = get_solstice_pdf_dir(app);

    let raw_title = title.or(file_name).unwrap_or_else(|| "Untitled.pdf".to_string());
    let clean_title = sanitize_pdf_title(&raw_title);
    let desired_name = format!("{}.pdf", clean_title);

    let target_path = match file_path {
        Some(path_str) => {
            let path = PathBuf::from(&path_str);
            if is_inside_dir(&path, &solstice_dir) {
                path
            } else {
                ensure_working_copy_locked(app, &path_str)?
            }
        }
        None => {
            let mut target = solstice_dir.join(&desired_name);
            let mut counter = 1;
            while target.exists() {
                target = solstice_dir.join(format!("{}-{}.pdf", clean_title, counter));
                counter += 1;
            }
            target
        }
    };

    atomic_write_file(&target_path, data)?;

    let final_name = target_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Document.pdf")
        .to_string();

    Ok((normalize_path(&target_path), final_name))
}

pub fn rename_working_pdf(
    app: &AppHandle,
    old_path_str: &str,
    new_title: &str,
) -> Result<(String, String), String> {
    let _guard = engine_lock().lock().map_err(|_| "Working copy lock poisoned".to_string())?;
    let old_path = PathBuf::from(old_path_str);
    if !old_path.exists() {
        return Err("File to rename does not exist".to_string());
    }

    let solstice_dir = get_solstice_pdf_dir(app);
    if !is_inside_dir(&old_path, &solstice_dir) {
        return Err("Cannot rename files outside the Solstice PDF working directory".to_string());
    }

    if new_title.trim().is_empty() {
        return Err("Title cannot be empty".to_string());
    }
    let clean_title = sanitize_pdf_title(new_title);

    let mut new_path = solstice_dir.join(format!("{}.pdf", clean_title));
    let mut counter = 1;
    let norm_old = normalize_path(&old_path);

    while new_path.exists() && normalize_path(&new_path) != norm_old {
        new_path = solstice_dir.join(format!("{}-{}.pdf", clean_title, counter));
        counter += 1;
    }

    let old_file_name = old_path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    let target_file_name = new_path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    let is_case_only_rename =
        new_path.exists() && normalize_path(&new_path) == norm_old && old_file_name != target_file_name;

    if is_case_only_rename {
        let tmp_name = solstice_dir.join(format!(".rename-{}.pdf", std::process::id()));
        fs::rename(&old_path, &tmp_name).map_err(|e| format!("Failed to stage PDF rename: {}", e))?;
        if let Err(e) = fs::rename(&tmp_name, &new_path) {
            let _ = fs::rename(&tmp_name, &old_path);
            return Err(format!("Failed to finalize PDF rename: {}", e));
        }
    } else if normalize_path(&new_path) != norm_old {
        fs::rename(&old_path, &new_path).map_err(|e| format!("Failed to rename PDF: {}", e))?;
    }

    let norm_new = normalize_path(&new_path);
    if norm_new != norm_old || is_case_only_rename {
        let mut map = load_working_copy_map(app);
        for (_, dest) in map.iter_mut() {
            if dest == &norm_old {
                *dest = norm_new.clone();
            }
        }
        save_working_copy_map(app, &map)?;
        if norm_new != norm_old {
            migrate_editor_state(app, &norm_old, &norm_new);
        }
    }

    let final_name = new_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Document.pdf")
        .to_string();

    Ok((norm_new, final_name))
}
