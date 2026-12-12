use crate::pdf_engine::normalize_path;
use serde::Serialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager};

/// Atomically writes bytes to `dest` via a synced sibling temp file + rename.
pub fn atomic_write_file(dest: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory '{}': {}", parent.display(), e))?;
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let file_name = dest.file_name().and_then(|n| n.to_str()).unwrap_or("temp.bin");
    let tmp_path = dest.with_file_name(format!(".{}.{}.{}.tmp", file_name, std::process::id(), stamp));

    let write_res = (|| -> Result<(), String> {
        let mut f = fs::File::create(&tmp_path)
            .map_err(|e| format!("Failed to create temp file '{}': {}", tmp_path.display(), e))?;
        f.write_all(bytes)
            .map_err(|e| format!("Failed to write temp file '{}': {}", tmp_path.display(), e))?;
        f.sync_all()
            .map_err(|e| format!("Failed to sync temp file '{}': {}", tmp_path.display(), e))?;
        Ok(())
    })();

    if let Err(e) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(e);
    }

    #[cfg(target_os = "windows")]
    {
        if dest.exists() {
            let bak_path =
                dest.with_file_name(format!(".{}.{}.{}.bak", file_name, std::process::id(), stamp));
            if let Err(e) = fs::rename(dest, &bak_path) {
                let _ = fs::remove_file(&tmp_path);
                return Err(format!("Failed to stage backup for '{}': {}", dest.display(), e));
            }
            if let Err(e) = fs::rename(&tmp_path, dest) {
                let _ = fs::rename(&bak_path, dest);
                let _ = fs::remove_file(&tmp_path);
                return Err(format!("Failed to finalize write to '{}': {}", dest.display(), e));
            }
            let _ = fs::remove_file(&bak_path);
            return Ok(());
        }
    }

    if let Err(e) = fs::rename(&tmp_path, dest) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Failed to finalize write to '{}': {}", dest.display(), e));
    }

    Ok(())
}

#[derive(Debug, Serialize)]
pub struct PdfEditorStateLoad {
    #[serde(rename = "stateJson")]
    pub state_json: Option<String>,
    #[serde(rename = "hasCleanBase")]
    pub has_clean_base: bool,
}

fn state_key(file_path: &str) -> String {
    let norm = normalize_path(&PathBuf::from(file_path));
    let mut hash: u64 = 14695981039346656037;
    for byte in norm.as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(1099511628211);
    }
    format!("{:016x}", hash)
}

fn annotations_path(app: &AppHandle, file_path: &str) -> PathBuf {
    let base_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    base_dir.join("pdf-annotations").join(format!("{}.json", state_key(file_path)))
}

fn clean_base_path(app: &AppHandle, file_path: &str) -> PathBuf {
    let base_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    base_dir.join("pdf-bases").join(format!("{}.pdf", state_key(file_path)))
}

fn header_decoded(request: &Request<'_>, name: &str) -> Option<String> {
    let raw = request.headers().get(name)?.to_str().ok()?;
    let decoded = urlencoding::decode(raw).ok()?.into_owned();
    let trimmed = decoded.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

pub fn migrate_editor_state(app: &AppHandle, old_path: &str, new_path: &str) {
    let old_ann = annotations_path(app, old_path);
    let new_ann = annotations_path(app, new_path);
    if old_ann.exists() && old_ann != new_ann {
        if let Some(parent) = new_ann.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if new_ann.exists() {
            let _ = fs::remove_file(&new_ann);
        }
        let _ = fs::rename(&old_ann, &new_ann);
    }

    let old_base = clean_base_path(app, old_path);
    let new_base = clean_base_path(app, new_path);
    if old_base.exists() && old_base != new_base {
        if let Some(parent) = new_base.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if new_base.exists() {
            let _ = fs::remove_file(&new_base);
        }
        let _ = fs::rename(&old_base, &new_base);
    }
}

#[tauri::command]
pub async fn pdf_load_editor_state(app: AppHandle, file_path: String) -> Result<PdfEditorStateLoad, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let ann_path = annotations_path(&app, &file_path);
        let base_path = clean_base_path(&app, &file_path);
        let state_json = fs::read_to_string(&ann_path).ok();
        Ok(PdfEditorStateLoad {
            state_json,
            has_clean_base: base_path.exists(),
        })
    })
    .await
    .map_err(|e| format!("Load PDF editor state worker failed: {}", e))?
}

pub fn update_clean_base_if_exists(app: &AppHandle, file_path: &str, bytes: &[u8]) {
    let base_path = clean_base_path(app, file_path);
    if base_path.exists() {
        let _ = atomic_write_file(&base_path, bytes);
    }
}

#[tauri::command]
pub async fn pdf_save_editor_state(
    app: AppHandle,
    file_path: String,
    state_json: String,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let ann_path = annotations_path(&app, &file_path);
        atomic_write_file(&ann_path, state_json.as_bytes())
    })
    .await
    .map_err(|e| format!("Save PDF editor state worker failed: {}", e))?
}

#[tauri::command]
pub async fn pdf_ensure_clean_base_raw(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected raw binary PDF base payload.".to_string());
    };
    let file_path = header_decoded(&request, "x-file-path")
        .ok_or_else(|| "Missing x-file-path header.".to_string())?;
    let data = bytes.to_vec();

    tauri::async_runtime::spawn_blocking(move || {
        let base_path = clean_base_path(&app, &file_path);
        if !base_path.exists() {
            atomic_write_file(&base_path, &data)?;
        }
        Ok(true)
    })
    .await
    .map_err(|e| format!("Clean PDF base worker failed: {}", e))?
}

#[tauri::command]
pub async fn pdf_read_clean_base_raw(app: AppHandle, file_path: String) -> Result<Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base_path = clean_base_path(&app, &file_path);
        let target = if base_path.exists() {
            base_path
        } else {
            PathBuf::from(&file_path)
        };
        let bytes = fs::read(&target)
            .map_err(|e| format!("Failed to read PDF base '{}': {}", target.display(), e))?;
        Ok(Response::new(bytes))
    })
    .await
    .map_err(|e| format!("Clean base read worker failed: {}", e))?
}

#[tauri::command]
pub async fn pdf_clear_editor_state(app: AppHandle, file_path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let ann_path = annotations_path(&app, &file_path);
        let base_path = clean_base_path(&app, &file_path);
        if ann_path.exists() {
            let _ = fs::remove_file(&ann_path);
        }
        if base_path.exists() {
            let _ = fs::remove_file(&base_path);
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Clear PDF editor state worker failed: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::{atomic_write_file, state_key};
    use std::fs;

    #[test]
    fn state_key_is_deterministic_and_distinct() {
        let k1 = state_key("/tmp/a.pdf");
        let k2 = state_key("/tmp/a.pdf");
        let k3 = state_key("/tmp/b.pdf");
        assert_eq!(k1, k2);
        assert_ne!(k1, k3);
        assert_eq!(k1.len(), 16);
    }

    #[test]
    fn atomic_write_replaces_target_cleanly_without_leftover_tmp() {
        let dir = std::env::temp_dir().join(format!("solstice_atomic_test_{}", std::process::id()));
        let target = dir.join("sample.pdf");
        atomic_write_file(&target, b"first-payload").expect("initial atomic write");
        atomic_write_file(&target, b"second-payload").expect("overwrite atomic write");
        assert_eq!(fs::read(&target).expect("read target"), b"second-payload");

        let leftover_tmps: Vec<_> = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftover_tmps.is_empty(), "expected no leftover .tmp files");
        let _ = fs::remove_dir_all(&dir);
    }
}
