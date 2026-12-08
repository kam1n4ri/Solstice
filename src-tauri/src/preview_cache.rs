use std::fs;
use std::path::{Path, PathBuf};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager};

fn cache_dir(app: &AppHandle) -> PathBuf {
    let base = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let dir = base.join("preview-cache");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn preview_cache_key(file_path: &str, last_modified: i64) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in file_path.as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash ^= last_modified as u64;
    hash = hash.wrapping_mul(0x100000001b3);
    format!("{:016x}.jpg", hash)
}

fn read_header(request: &Request<'_>, key: &str) -> Option<String> {
    let val = request.headers().get(key)?.to_str().ok()?;
    urlencoding::decode(val).ok().map(|s| s.into_owned())
}

#[tauri::command]
pub async fn preview_cache_get(
    app: AppHandle,
    file_path: String,
    last_modified: Option<i64>,
) -> Result<Response, String> {
    let mtime = last_modified.unwrap_or(0);
    tauri::async_runtime::spawn_blocking(move || {
        let canon = Path::new(&file_path)
            .canonicalize()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or(file_path);
        let key = preview_cache_key(&canon, mtime);
        let path = cache_dir(&app).join(key);
        match fs::read(&path) {
            Ok(bytes) if !bytes.is_empty() => Response::new(bytes),
            _ => Response::new(Vec::new()),
        }
    })
    .await
    .map_err(|e| format!("Preview cache read error: {}", e))
}

#[tauri::command]
pub async fn preview_cache_put(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Ok(false);
    };
    let Some(file_path) = read_header(&request, "x-file-path") else {
        return Ok(false);
    };
    let mtime = read_header(&request, "x-last-modified")
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(0);
    let owned = bytes.to_vec();
    if owned.is_empty() {
        return Ok(false);
    }

    tauri::async_runtime::spawn_blocking(move || {
        let canon = Path::new(&file_path)
            .canonicalize()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or(file_path);
        let key = preview_cache_key(&canon, mtime);
        let path = cache_dir(&app).join(key);
        fs::write(&path, &owned).is_ok()
    })
    .await
    .map_err(|e| format!("Preview cache write error: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cache_key_changes_with_path_and_mtime() {
        let a = preview_cache_key("/tmp/a.pdf", 100);
        let b = preview_cache_key("/tmp/a.pdf", 101);
        let c = preview_cache_key("/tmp/b.pdf", 100);
        assert_ne!(a, b);
        assert_ne!(a, c);
        assert!(a.ends_with(".jpg"));
    }
}
