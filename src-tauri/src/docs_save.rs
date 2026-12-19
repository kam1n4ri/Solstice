use crate::docs_engine::{
    get_solstice_docs_dir, is_inside_dir, resolve_working_doc_path, sanitize_doc_title,
};
use crate::docs_types::{DocsSavePayload, DocsSaveResult};
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::AppHandle;

static TMP_COUNTER: AtomicU64 = AtomicU64::new(0);

const DOC_FILTERS: [(&str, &str, &[&str]); 4] = [
    ("html", "HTML Document", &["html", "htm"]),
    ("docx", "Word Document", &["docx"]),
    ("md", "Markdown Document", &["md"]),
    ("txt", "Plain Text Document", &["txt"]),
];

/// Crash-safe atomic file write (write temp file in same directory, then swap into place).
/// Uses a backup-swap fallback on Windows where renaming over an existing file can fail.
pub fn atomic_write_bytes(target_path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = target_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create target directory: {}", e))?;
    }

    let file_name = target_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("doc");
    let seq = TMP_COUNTER.fetch_add(1, Ordering::Relaxed);
    let pid = std::process::id();
    let tmp_path = target_path.with_file_name(format!(".{}.{}.{}.soltmp", file_name, pid, seq));

    fs::write(&tmp_path, bytes)
        .map_err(|e| format!("Failed to write temporary document file: {}", e))?;

    match fs::rename(&tmp_path, target_path) {
        Ok(()) => Ok(()),
        Err(first_err) => {
            // Windows does not allow fs::rename over an existing destination.
            if target_path.exists() {
                let bak_path =
                    target_path.with_file_name(format!(".{}.{}.{}.solbak", file_name, pid, seq));
                if fs::rename(target_path, &bak_path).is_ok() {
                    match fs::rename(&tmp_path, target_path) {
                        Ok(()) => {
                            let _ = fs::remove_file(&bak_path);
                            return Ok(());
                        }
                        Err(second_err) => {
                            let _ = fs::rename(&bak_path, target_path);
                            let _ = fs::remove_file(&tmp_path);
                            return Err(format!("Failed to replace document file: {}", second_err));
                        }
                    }
                }
            }
            let _ = fs::remove_file(&tmp_path);
            Err(format!("Failed to finalize document save: {}", first_err))
        }
    }
}

pub async fn execute_docs_save(
    app: &AppHandle,
    payload: DocsSavePayload,
) -> Result<DocsSaveResult, String> {
    let is_save_as = payload.is_save_as.unwrap_or(false);
    let target_path = if is_save_as || payload.file_path.is_none() {
        let clean_title = sanitize_doc_title(&payload.title);
        let default_ext = match payload.format.as_deref() {
            Some("docx") => "docx",
            Some("md") => "md",
            Some("txt") => "txt",
            _ => "html",
        };
        let default_name = format!("{}.{}", clean_title, default_ext);

        let mut dialog = rfd::AsyncFileDialog::new()
            .set_title(if is_save_as {
                "Save Document As"
            } else {
                "Save Document"
            })
            .set_file_name(&default_name);

        if let Some((_, label, exts)) = DOC_FILTERS.iter().find(|(id, _, _)| *id == default_ext) {
            dialog = dialog.add_filter(*label, exts);
        }
        for (id, label, exts) in DOC_FILTERS {
            if id != default_ext {
                dialog = dialog.add_filter(label, exts);
            }
        }
        dialog = dialog.add_filter(
            "All Supported Documents",
            &["html", "htm", "docx", "md", "txt"],
        );

        match dialog.save_file().await {
            Some(h) => h.path().to_path_buf(),
            None => {
                return Ok(DocsSaveResult {
                    success: false,
                    canceled: Some(true),
                    file_path: None,
                    title: None,
                    is_external: None,
                    error: None,
                })
            }
        }
    } else {
        resolve_working_doc_path(app, payload.file_path.as_deref().unwrap(), &payload.title)?
    };

    let target_ext = target_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();

    if target_ext == "docx" {
        let data = payload
            .data
            .ok_or_else(|| "Missing binary Word (.docx) payload for .docx target".to_string())?;
        atomic_write_bytes(&target_path, &data)?;
    } else {
        let text = match target_ext.as_str() {
            "md" => payload.md_content.as_deref().unwrap_or(&payload.content),
            "txt" => payload.txt_content.as_deref().unwrap_or(&payload.content),
            _ => &payload.content,
        };
        atomic_write_bytes(&target_path, text.as_bytes())?;
    }

    let docs_dir = get_solstice_docs_dir(app);
    let is_external = !is_inside_dir(&target_path, &docs_dir);

    let file_title = target_path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(&payload.title)
        .to_string();

    Ok(DocsSaveResult {
        success: true,
        canceled: None,
        file_path: if is_external {
            None
        } else {
            Some(target_path.to_string_lossy().to_string())
        },
        title: if is_external { None } else { Some(file_title) },
        is_external: Some(is_external),
        error: None,
    })
}

#[cfg(test)]
mod tests {
    use super::atomic_write_bytes;
    use std::fs;

    #[test]
    fn atomic_write_bytes_replaces_existing_without_leftover_tmp() {
        let dir = std::env::temp_dir().join(format!("solstice_docs_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let target = dir.join("note.html");
        atomic_write_bytes(&target, b"<p>v1</p>").unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "<p>v1</p>");

        atomic_write_bytes(&target, b"<p>v2</p>").unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "<p>v2</p>");

        let leftovers: Vec<_> = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok())
            .map(|e| e.file_name().to_string_lossy().to_string())
            .filter(|n| n.ends_with(".soltmp") || n.ends_with(".solbak"))
            .collect();
        assert!(leftovers.is_empty(), "Unexpected temp files: {:?}", leftovers);

        let _ = fs::remove_dir_all(&dir);
    }
}
