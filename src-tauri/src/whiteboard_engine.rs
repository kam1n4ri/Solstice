use crate::docs_save::atomic_write_bytes;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const WORKING_COPY_MAP_FILE: &str = "whiteboard-working-copies.json";

pub fn get_solstice_whiteboards_dir(app: &AppHandle) -> PathBuf {
    let docs = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = docs.join("Solstice").join("Whiteboards");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn get_working_copy_map_path(app: &AppHandle) -> PathBuf {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| get_solstice_whiteboards_dir(app));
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

fn save_working_copy_map(app: &AppHandle, map: &HashMap<String, String>) {
    let map_path = get_working_copy_map_path(app);
    if let Ok(content) = serde_json::to_string_pretty(map) {
        let _ = atomic_write_bytes(&map_path, content.as_bytes());
    }
}

fn normalize_path(p: &Path) -> PathBuf {
    p.canonicalize().unwrap_or_else(|_| p.to_path_buf())
}

pub fn is_inside_dir(path: &Path, dir: &Path) -> bool {
    normalize_path(path).starts_with(normalize_path(dir))
}

fn update_mapped_destination(app: &AppHandle, old_norm: &str, new_path: &Path) {
    let new_norm = normalize_path(new_path).to_string_lossy().to_string();
    let mut map = load_working_copy_map(app);
    let mut updated = false;
    for (_, dest) in map.iter_mut() {
        if dest == old_norm {
            *dest = new_norm.clone();
            updated = true;
        }
    }
    if updated {
        save_working_copy_map(app, &map);
    }
}

/// Ensures an external whiteboard file is isolated in ~/Documents/Solstice/Whiteboards/.
/// External files are NEVER mutated; reuses existing mapped working copies without duplicates.
pub fn ensure_working_whiteboard(
    app: &AppHandle,
    source_path_str: &str,
) -> Result<PathBuf, String> {
    let source_path = PathBuf::from(source_path_str);
    if !source_path.exists() {
        return Err("Whiteboard file does not exist on disk".to_string());
    }

    let whiteboards_dir = get_solstice_whiteboards_dir(app);
    if is_inside_dir(&source_path, &whiteboards_dir) {
        return Ok(source_path);
    }

    let norm_source = normalize_path(&source_path).to_string_lossy().to_string();
    let mut map = load_working_copy_map(app);

    if let Some(existing_str) = map.get(&norm_source) {
        let existing_path = PathBuf::from(existing_str);
        if existing_path.exists() {
            return Ok(existing_path);
        }
    }

    let file_stem = source_path
        .file_stem()
        .and_then(|s| s.to_str())
        .map(sanitize_whiteboard_title)
        .unwrap_or_else(|| "Untitled whiteboard".to_string());
    let ext = source_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("excalidraw");

    let target_path = get_unique_whiteboard_path(&whiteboards_dir, &file_stem, ext, None);
    fs::copy(&source_path, &target_path)
        .map_err(|e| format!("Failed to create working copy in Whiteboards: {}", e))?;

    let norm_target = normalize_path(&target_path).to_string_lossy().to_string();
    map.insert(norm_source, norm_target);
    save_working_copy_map(app, &map);

    Ok(target_path)
}

pub fn sanitize_whiteboard_title(title: &str) -> String {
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
        let mut stripped_any = false;
        for ext in [".excalidraw", ".tldr", ".json", ".solstice"] {
            if lower.ends_with(ext) {
                base.truncate(base.len() - ext.len());
                base = base.trim().to_string();
                stripped_any = true;
                break;
            }
        }
        if !stripped_any {
            break;
        }
    }

    if base.is_empty() {
        "Untitled whiteboard".to_string()
    } else {
        base
    }
}

pub fn get_unique_whiteboard_path(
    dir: &Path,
    base_name: &str,
    ext: &str,
    current_path: Option<&str>,
) -> PathBuf {
    let trimmed_base = base_name.trim();
    let clean_base = if trimmed_base.is_empty() {
        "Untitled whiteboard"
    } else {
        trimmed_base
    };
    let trimmed_ext = ext.trim();
    let clean_ext = if trimmed_ext.is_empty() {
        ".excalidraw".to_string()
    } else if trimmed_ext.starts_with('.') {
        trimmed_ext.to_string()
    } else {
        format!(".{}", trimmed_ext)
    };

    let initial = dir.join(format!("{}{}", clean_base, clean_ext));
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
        let candidate = dir.join(format!("{} ({}){}", clean_base, counter, clean_ext));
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

pub fn save_working_whiteboard(
    app: &AppHandle,
    title: &str,
    content: &str,
    active_path: Option<&str>,
    draft_id: Option<&str>,
) -> Result<(PathBuf, String), String> {
    let whiteboards_dir = get_solstice_whiteboards_dir(app);
    let is_custom_title = !title.trim().is_empty() && title.trim() != "Untitled whiteboard";

    let raw_title = if is_custom_title {
        title.trim().to_string()
    } else if let Some(p) = active_path.filter(|s| !s.is_empty()) {
        Path::new(p)
            .file_stem()
            .and_then(|s| s.to_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| {
                let suffix = draft_id
                    .and_then(|id| id.get(id.len().saturating_sub(6)..))
                    .unwrap_or("board");
                format!("Untitled_{}", suffix)
            })
    } else {
        let suffix = draft_id
            .and_then(|id| id.get(id.len().saturating_sub(6)..))
            .unwrap_or("board");
        format!("Untitled_{}", suffix)
    };
    let clean_title = sanitize_whiteboard_title(&raw_title);

    let target_path = match active_path.filter(|s| !s.is_empty()) {
        Some(fp) => {
            let existing = PathBuf::from(fp);
            let working_path = if is_inside_dir(&existing, &whiteboards_dir) {
                existing
            } else if existing.exists() {
                ensure_working_whiteboard(app, fp)?
            } else {
                get_unique_whiteboard_path(&whiteboards_dir, &clean_title, ".excalidraw", None)
            };

            let raw_ext = working_path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("excalidraw");
            let is_tldr = raw_ext.eq_ignore_ascii_case("tldr");
            let target_ext = if is_tldr { "excalidraw" } else { raw_ext };
            let desired_name = format!("{}.{}", clean_title, target_ext);

            if working_path.file_name().and_then(|n| n.to_str()) != Some(&desired_name) {
                let working_str = working_path.to_string_lossy().to_string();
                let unique = get_unique_whiteboard_path(
                    &whiteboards_dir,
                    &clean_title,
                    target_ext,
                    Some(&working_str),
                );
                if unique != working_path {
                    let norm_old = normalize_path(&working_path).to_string_lossy().to_string();
                    if working_path.exists() && !is_tldr {
                        let is_case_only = working_path
                            .to_string_lossy()
                            .eq_ignore_ascii_case(&unique.to_string_lossy());
                        let renamed = if is_case_only {
                            let temp = working_path.with_file_name(format!(
                                ".{}.case_tmp.{}",
                                clean_title,
                                std::process::id()
                            ));
                            fs::rename(&working_path, &temp)
                                .and_then(|_| fs::rename(&temp, &unique))
                                .is_ok()
                        } else {
                            fs::rename(&working_path, &unique).is_ok()
                        };
                        if renamed {
                            update_mapped_destination(app, &norm_old, &unique);
                        }
                    } else if is_tldr {
                        atomic_write_bytes(&unique, content.as_bytes())?;
                        update_mapped_destination(app, &norm_old, &unique);
                        return Ok((unique, clean_title));
                    }
                    unique
                } else {
                    working_path
                }
            } else {
                working_path
            }
        }
        None => get_unique_whiteboard_path(&whiteboards_dir, &clean_title, ".excalidraw", None),
    };

    atomic_write_bytes(&target_path, content.as_bytes())?;
    Ok((target_path, clean_title))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_whiteboard_title_strips_extensions_and_invalid_chars() {
        assert_eq!(sanitize_whiteboard_title("My:Board/Draft.excalidraw"), "My-Board-Draft");
        assert_eq!(sanitize_whiteboard_title("   .tldr  "), "Untitled whiteboard");
        assert_eq!(sanitize_whiteboard_title("Sprint.solstice.json"), "Sprint");
    }

    #[test]
    fn unique_whiteboard_path_avoids_overwriting_neighbors() {
        let dir = std::env::temp_dir().join(format!("solstice_wb_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let first = get_unique_whiteboard_path(&dir, "Flow", "excalidraw", None);
        assert_eq!(first.file_name().unwrap(), "Flow.excalidraw");
        atomic_write_bytes(&first, b"{}").unwrap();

        let second = get_unique_whiteboard_path(&dir, "Flow", "excalidraw", None);
        assert_eq!(second.file_name().unwrap(), "Flow (1).excalidraw");

        let reused = get_unique_whiteboard_path(
            &dir,
            "Flow",
            "excalidraw",
            Some(&first.to_string_lossy()),
        );
        assert_eq!(reused, first);

        let _ = fs::remove_dir_all(&dir);
    }
}
