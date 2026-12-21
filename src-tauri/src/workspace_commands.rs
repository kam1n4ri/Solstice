use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct StorageCategoryStat {
    pub id: String,
    pub label: String,
    pub bytes: u64,
    #[serde(rename = "fileCount")]
    pub file_count: usize,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SolsticeStorageInfo {
    #[serde(rename = "rootPath")]
    pub root_path: String,
    #[serde(rename = "totalBytes")]
    pub total_bytes: u64,
    #[serde(rename = "fileCount")]
    pub file_count: usize,
    pub categories: Vec<StorageCategoryStat>,
}

const KNOWN_WORKSPACE_FOLDERS: [(&str, &str, &str); 6] = [
    ("docs", "Documents", "Documents"),
    ("pdf", "PDFs", "PDFs"),
    ("whiteboard", "Whiteboards", "Whiteboards"),
    ("photo", "Photos", "Photos"),
    ("recipes", "Recipes", "Recipes"),
    ("fonts", "Fonts", "Fonts"),
];

fn get_solstice_root_dir(app: &AppHandle) -> PathBuf {
    let docs = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let root = docs.join("Solstice");
    let _ = fs::create_dir_all(&root);
    root
}

fn collect_dir_stats(dir: &Path, total_bytes: &mut u64, file_count: &mut usize) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                collect_dir_stats(&path, total_bytes, file_count);
            } else if path.is_file() {
                *file_count += 1;
                if let Ok(meta) = entry.metadata() {
                    *total_bytes += meta.len();
                }
            }
        }
    }
}

fn collect_workspace_breakdown(root: &Path) -> (u64, usize, Vec<StorageCategoryStat>) {
    let mut total_bytes = 0u64;
    let mut file_count = 0usize;
    collect_dir_stats(root, &mut total_bytes, &mut file_count);

    let mut categorized_bytes = 0u64;
    let mut categorized_files = 0usize;
    let mut categories = Vec::with_capacity(KNOWN_WORKSPACE_FOLDERS.len() + 1);

    for (id, folder_name, label) in KNOWN_WORKSPACE_FOLDERS {
        let mut bytes = 0u64;
        let mut count = 0usize;
        let sub = root.join(folder_name);
        if sub.exists() {
            collect_dir_stats(&sub, &mut bytes, &mut count);
        }
        categorized_bytes += bytes;
        categorized_files += count;
        categories.push(StorageCategoryStat {
            id: id.to_string(),
            label: label.to_string(),
            bytes,
            file_count: count,
        });
    }

    let other_bytes = total_bytes.saturating_sub(categorized_bytes);
    let other_files = file_count.saturating_sub(categorized_files);
    if other_files > 0 || other_bytes > 0 {
        categories.push(StorageCategoryStat {
            id: "other".to_string(),
            label: "Other".to_string(),
            bytes: other_bytes,
            file_count: other_files,
        });
    }

    (total_bytes, file_count, categories)
}

#[tauri::command]
pub fn get_solstice_storage_info(app: AppHandle) -> SolsticeStorageInfo {
    let root = get_solstice_root_dir(&app);
    let (total_bytes, file_count, categories) = collect_workspace_breakdown(&root);

    SolsticeStorageInfo {
        root_path: root.to_string_lossy().to_string(),
        total_bytes,
        file_count,
        categories,
    }
}

#[tauri::command]
pub fn open_solstice_folder(app: AppHandle) -> Result<(), String> {
    let root = get_solstice_root_dir(&app);

    #[cfg(target_os = "windows")]
    {
        let clean_root = crate::engine_paths::clean_native_path(root.clone());
        std::process::Command::new("explorer")
            .arg(&clean_root)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&root)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&root)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn collect_dir_stats_counts_nested_files_and_bytes() {
        let root = std::env::temp_dir().join(format!("solstice_ws_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let docs_dir = root.join("Documents");
        let pdf_dir = root.join("PDFs");
        fs::create_dir_all(&docs_dir).unwrap();
        fs::create_dir_all(&pdf_dir).unwrap();
        fs::write(root.join("loose.txt"), b"12345").unwrap();
        fs::write(docs_dir.join("b.docx"), b"1234567").unwrap();
        fs::write(pdf_dir.join("c.pdf"), b"123").unwrap();

        let (total_bytes, file_count, categories) = collect_workspace_breakdown(&root);

        assert_eq!(file_count, 3);
        assert_eq!(total_bytes, 15);
        assert_eq!(categories[0].id, "docs");
        assert_eq!(categories[0].bytes, 7);
        assert_eq!(categories[1].id, "pdf");
        assert_eq!(categories[1].bytes, 3);
        let other = categories.iter().find(|c| c.id == "other").unwrap();
        assert_eq!(other.bytes, 5);
        assert_eq!(other.file_count, 1);
        let _ = fs::remove_dir_all(&root);
    }
}
