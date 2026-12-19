use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const MAX_HISTORY_ITEMS: usize = 100;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolboxHistoryItem {
    pub id: String,
    #[serde(rename = "toolId")]
    pub tool_id: String, // "video-downloader" | "lecture-capture"
    pub title: String,
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    #[serde(rename = "formatLabel")]
    pub format_label: String,
    #[serde(rename = "sourceUrl", default)]
    pub source_url: Option<String>,
    #[serde(rename = "thumbnailUrl", default)]
    pub thumbnail_url: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: u64,
    #[serde(default = "default_exists")]
    pub exists: bool,
}

fn default_exists() -> bool {
    true
}

fn history_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed resolving app data dir: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating app data dir: {}", e))?;
    Ok(dir.join("toolbox_history.json"))
}

fn read_history_from_path(path: &Path) -> Vec<ToolboxHistoryItem> {
    let raw = match fs::read_to_string(path) {
        Ok(s) => s,
        Err(_) => return Vec::new(),
    };
    let mut items: Vec<ToolboxHistoryItem> = serde_json::from_str(&raw).unwrap_or_default();
    for item in &mut items {
        let p = Path::new(&item.file_path);
        item.exists = p.is_file();
        if item.exists {
            if let Ok(meta) = fs::metadata(p) {
                item.file_size = meta.len();
            }
        }
    }
    items
}

fn write_history_to_path(path: &Path, items: &[ToolboxHistoryItem]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(items).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json.as_bytes()).map_err(|e| e.to_string())?;
    if path.exists() {
        let _ = fs::remove_file(path);
    }
    fs::rename(&tmp, path).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn list_history(app: &AppHandle) -> Result<Vec<ToolboxHistoryItem>, String> {
    let path = history_file_path(app)?;
    Ok(read_history_from_path(&path))
}

pub fn record_history_item(
    app: &AppHandle,
    tool_id: &str,
    title: &str,
    file_path: &Path,
    format_label: &str,
    source_url: Option<String>,
    thumbnail_url: Option<String>,
) -> Result<ToolboxHistoryItem, String> {
    let store_path = history_file_path(app)?;
    let mut items = read_history_from_path(&store_path);

    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let file_size = fs::metadata(file_path).map(|m| m.len()).unwrap_or(0);
    let file_name = file_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Output")
        .to_string();
    let path_str = file_path.to_string_lossy().to_string();

    // Deduplicate same file path so re-downloading updates the top entry cleanly
    items.retain(|it| it.file_path != path_str);

    let entry = ToolboxHistoryItem {
        id: format!("tb_{}_{}", now_ms, items.len()),
        tool_id: tool_id.to_string(),
        title: if title.trim().is_empty() {
            file_name.clone()
        } else {
            title.trim().to_string()
        },
        file_path: path_str,
        file_name,
        file_size,
        format_label: format_label.to_string(),
        source_url,
        thumbnail_url,
        created_at: now_ms,
        exists: file_path.is_file(),
    };

    items.insert(0, entry.clone());
    if items.len() > MAX_HISTORY_ITEMS {
        items.truncate(MAX_HISTORY_ITEMS);
    }
    write_history_to_path(&store_path, &items)?;
    Ok(entry)
}

pub fn remove_history_item(app: &AppHandle, id: &str) -> Result<Vec<ToolboxHistoryItem>, String> {
    let store_path = history_file_path(app)?;
    let mut items = read_history_from_path(&store_path);
    items.retain(|it| it.id != id);
    write_history_to_path(&store_path, &items)?;
    Ok(items)
}

pub fn clear_history(app: &AppHandle) -> Result<(), String> {
    let store_path = history_file_path(app)?;
    write_history_to_path(&store_path, &[])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn history_roundtrips_and_tracks_existence() {
        let dir = std::env::temp_dir().join(format!("solstice-hist-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let store = dir.join("toolbox_history.json");
        let sample = dir.join("demo.mp4");
        fs::write(&sample, b"123456").unwrap();

        let item = ToolboxHistoryItem {
            id: "tb_1".into(),
            tool_id: "video-downloader".into(),
            title: "Demo Video".into(),
            file_path: sample.to_string_lossy().into(),
            file_name: "demo.mp4".into(),
            file_size: 0,
            format_label: "MP4 · 1080p".into(),
            source_url: Some("https://example.com/v".into()),
            thumbnail_url: None,
            created_at: 1000,
            exists: false,
        };
        write_history_to_path(&store, &[item]).unwrap();
        let loaded = read_history_from_path(&store);
        assert_eq!(loaded.len(), 1);
        assert!(loaded[0].exists);
        assert_eq!(loaded[0].file_size, 6);

        let _ = fs::remove_dir_all(&dir);
    }
}
