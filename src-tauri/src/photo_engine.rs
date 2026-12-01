use base64::Engine;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

use crate::photo_types::PhotoWorkingCopyRecord;

pub fn get_solstice_photos_dir(app: &AppHandle) -> PathBuf {
    let docs = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = docs.join("Solstice").join("Photos");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn sanitize_photo_title(title: &str) -> String {
    let cleaned: String = title
        .trim()
        .chars()
        .map(|c| match c {
            '/' | '\\' | '?' | '%' | '*' | ':' | '|' | '"' | '<' | '>' => '-',
            other => other,
        })
        .collect();

    let mut base = cleaned.trim().to_string();
    loop {
        let lower = base.to_lowercase();
        let mut stripped = false;
        for ext in [".solphoto", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".bmp", ".gif"] {
            if lower.ends_with(ext) {
                base.truncate(base.len() - ext.len());
                base = base.trim().to_string();
                stripped = true;
                break;
            }
        }
        if !stripped {
            break;
        }
    }

    if base.is_empty() {
        "Untitled photo".to_string()
    } else {
        base
    }
}

pub fn get_unique_photo_path(
    dir: &Path,
    base_name: &str,
    current_path: Option<&str>,
) -> PathBuf {
    let clean = sanitize_photo_title(base_name);
    let initial = dir.join(format!("{}.solphoto", clean));
    if let Some(cp) = current_path {
        if cp == initial.to_string_lossy() {
            return initial;
        }
    }
    if !initial.exists() {
        return initial;
    }

    let mut counter = 1;
    loop {
        let candidate = dir.join(format!("{} ({}).solphoto", clean, counter));
        if let Some(cp) = current_path {
            if cp == candidate.to_string_lossy() {
                return candidate;
            }
        }
        if !candidate.exists() {
            return candidate;
        }
        counter += 1;
    }
}

pub fn is_inside_dir(path: &Path, dir: &Path) -> bool {
    let canon_dir = dir.canonicalize().unwrap_or_else(|_| dir.to_path_buf());
    let canon_path = path.canonicalize().unwrap_or_else(|_| path.to_path_buf());
    canon_path.starts_with(&canon_dir)
}

fn registry_path(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| get_solstice_photos_dir(app));
    let _ = fs::create_dir_all(&dir);
    dir.join("photo-working-copies.json")
}

pub fn lookup_working_copy(app: &AppHandle, external_path: &str) -> Option<PathBuf> {
    let raw = fs::read_to_string(registry_path(app)).ok()?;
    let list: Vec<PhotoWorkingCopyRecord> = serde_json::from_str(&raw).ok()?;
    let norm = fs::canonicalize(external_path)
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| external_path.to_string());
    list.into_iter()
        .find(|r| r.external_path == norm)
        .map(|r| PathBuf::from(r.working_copy_path))
        .filter(|p| p.is_file())
}

pub fn register_working_copy(app: &AppHandle, external_path: &str, working_path: &str) {
    let path = registry_path(app);
    let mut list: Vec<PhotoWorkingCopyRecord> = fs::read_to_string(&path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let norm = fs::canonicalize(external_path)
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| external_path.to_string());
    list.retain(|r| r.external_path != norm);
    list.push(PhotoWorkingCopyRecord {
        external_path: norm,
        working_copy_path: working_path.to_string(),
    });
    if let Ok(json) = serde_json::to_string_pretty(&list) {
        let _ = fs::write(path, json);
    }
}

pub fn prune_working_copy_by_target(app: &AppHandle, working_path: &str) {
    let path = registry_path(app);
    let Ok(raw) = fs::read_to_string(&path) else {
        return;
    };
    let Ok(mut list) = serde_json::from_str::<Vec<PhotoWorkingCopyRecord>>(&raw) else {
        return;
    };
    let before = list.len();
    list.retain(|r| r.working_copy_path != working_path);
    if list.len() != before {
        if let Ok(json) = serde_json::to_string_pretty(&list) {
            let _ = fs::write(path, json);
        }
    }
}

pub fn read_image_as_data_url(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|e| format!("Failed to read image: {}", e))?;
    if bytes.is_empty() {
        return Err("Image file is empty".to_string());
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "svg" => "image/svg+xml",
        _ => return Err(format!("Unsupported image format: .{}", ext)),
    };
    let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", mime, encoded))
}

#[cfg(test)]
mod tests {
    use super::sanitize_photo_title;

    #[test]
    fn sanitize_photo_title_strips_extensions_and_bad_chars() {
        assert_eq!(sanitize_photo_title("sunset:01.png"), "sunset-01");
        assert_eq!(sanitize_photo_title("   "), "Untitled photo");
        assert_eq!(sanitize_photo_title("draft.solphoto"), "draft");
    }
}
