use crate::docs_engine::{get_solstice_docs_dir, get_unique_doc_path, sanitize_doc_title};
use crate::pdf_annotation_store::atomic_write_file;
use crate::pdf_engine::save_working_pdf;
use crate::recipes_steps::RecipeValue;
use crate::recipes_store::{format_recipe_filename, get_solstice_recipes_dir, sanitize_output_stem};
use crate::recipes_types::{RecipeNode, RecipeRunOutput};
use std::cmp::Ordering;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering as AtomicOrdering};
use std::sync::{Arc, Mutex};
use tauri::AppHandle;

#[derive(Default)]
pub struct RecipesCancelState {
    active: Mutex<Option<Arc<AtomicBool>>>,
}

impl RecipesCancelState {
    pub fn begin(&self) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut guard) = self.active.lock() {
            if let Some(prev) = guard.replace(Arc::clone(&flag)) {
                prev.store(true, AtomicOrdering::SeqCst);
            }
        }
        flag
    }

    pub fn cancel(&self) -> bool {
        if let Ok(guard) = self.active.lock() {
            if let Some(flag) = guard.as_ref() {
                flag.store(true, AtomicOrdering::SeqCst);
                return true;
            }
        }
        false
    }

    pub fn finish(&self, flag: &Arc<AtomicBool>) {
        if let Ok(mut guard) = self.active.lock() {
            if let Some(current) = guard.as_ref() {
                if Arc::ptr_eq(current, flag) {
                    *guard = None;
                }
            }
        }
    }
}

pub fn is_image_path(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .as_deref(),
        Some("png" | "jpg" | "jpeg" | "webp" | "bmp" | "gif" | "tif" | "tiff")
    )
}

pub fn is_pdf_path(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .as_deref(),
        Some("pdf")
    )
}

fn is_supported_input_file(path: &Path) -> bool {
    is_pdf_path(path) || is_image_path(path)
}

fn is_hidden_or_junk(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return true;
    };
    name.starts_with('.') || name.eq_ignore_ascii_case("thumbs.db") || name.eq_ignore_ascii_case("desktop.ini")
}

/// Natural case-insensitive alphanumeric comparison (`img_2` < `img_10`).
pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let mut ai = a.chars().peekable();
    let mut bi = b.chars().peekable();

    loop {
        match (ai.peek(), bi.peek()) {
            (None, None) => return Ordering::Equal,
            (None, Some(_)) => return Ordering::Less,
            (Some(_), None) => return Ordering::Greater,
            (Some(&ac), Some(&bc)) if ac.is_ascii_digit() && bc.is_ascii_digit() => {
                let mut an = String::new();
                while let Some(&c) = ai.peek() {
                    if c.is_ascii_digit() {
                        an.push(c);
                        ai.next();
                    } else {
                        break;
                    }
                }
                let mut bn = String::new();
                while let Some(&c) = bi.peek() {
                    if c.is_ascii_digit() {
                        bn.push(c);
                        bi.next();
                    } else {
                        break;
                    }
                }
                let a_trim = an.trim_start_matches('0');
                let b_trim = bn.trim_start_matches('0');
                let num_ord = a_trim.len().cmp(&b_trim.len()).then_with(|| a_trim.cmp(b_trim));
                if num_ord != Ordering::Equal {
                    return num_ord;
                }
                if an.len() != bn.len() {
                    return an.len().cmp(&bn.len());
                }
            }
            (Some(_), Some(_)) => {
                let ac = ai.next().unwrap().to_lowercase().next().unwrap_or('\0');
                let bc = bi.next().unwrap().to_lowercase().next().unwrap_or('\0');
                if ac != bc {
                    return ac.cmp(&bc);
                }
            }
        }
    }
}

fn collect_dir_recursive(dir: &Path, out: &mut Vec<PathBuf>, depth: usize) {
    if depth > 12 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut children: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| !is_hidden_or_junk(p))
        .collect();
    children.sort_by(|a, b| {
        let an = a.file_name().and_then(|s| s.to_str()).unwrap_or("");
        let bn = b.file_name().and_then(|s| s.to_str()).unwrap_or("");
        natural_cmp(an, bn)
    });

    for path in children {
        if path.is_dir() {
            collect_dir_recursive(&path, out, depth + 1);
        } else if path.is_file() && is_supported_input_file(&path) {
            out.push(path);
        }
    }
}

/// Expands a mixed list of files and folders into deduplicated, naturally sorted input files.
/// Also returns an optional folder label when the user dropped a single folder.
pub fn expand_input_paths(raw_paths: &[String]) -> (Vec<PathBuf>, Option<String>) {
    let mut collected = Vec::new();
    let single_folder_label = if raw_paths.len() == 1 {
        let p = PathBuf::from(&raw_paths[0]);
        if p.is_dir() {
            p.file_name().and_then(|n| n.to_str()).map(|s| s.to_string())
        } else {
            None
        }
    } else {
        None
    };

    for raw in raw_paths {
        let p = PathBuf::from(raw);
        if p.is_dir() {
            collect_dir_recursive(&p, &mut collected, 0);
        } else if p.is_file() && is_supported_input_file(&p) {
            collected.push(p);
        }
    }

    let mut seen = HashSet::new();
    let mut deduped = Vec::with_capacity(collected.len());
    for p in collected {
        let key = fs::canonicalize(&p).unwrap_or_else(|_| p.clone());
        if seen.insert(key) {
            deduped.push(p);
        }
    }
    (deduped, single_folder_label)
}

pub fn unique_file_path(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let first = dir.join(format!("{}.{}", stem, ext));
    if !first.exists() {
        return first;
    }
    for n in 2..9999 {
        let candidate = dir.join(format!("{} ({}).{}", stem, n, ext));
        if !candidate.exists() {
            return candidate;
        }
    }
    first
}

pub fn unique_dir_path(base: &Path, folder_name: &str) -> PathBuf {
    let first = base.join(folder_name);
    if !first.exists() {
        return first;
    }
    for n in 2..999 {
        let candidate = base.join(format!("{} ({})", folder_name, n));
        if !candidate.exists() {
            return candidate;
        }
    }
    first
}

/// Saves a completed recipe output and returns `(output_info, next_counter)`.
pub fn save_recipe_output(
    app: &AppHandle,
    value: RecipeValue,
    output_node: Option<&RecipeNode>,
    counter: u32,
) -> Result<(RecipeRunOutput, u32), String> {
    let pattern = output_node
        .and_then(|n| n.config.get("namePattern"))
        .and_then(|v| v.as_str())
        .unwrap_or("{name}");
    let destination = output_node
        .and_then(|n| n.config.get("destination"))
        .and_then(|v| v.as_str())
        .unwrap_or("solstice");
    let export_dir = output_node
        .and_then(|n| n.config.get("exportDir"))
        .and_then(|v| v.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());
    let image_folder_mode = output_node
        .and_then(|n| n.config.get("imageFolderMode"))
        .and_then(|v| v.as_str())
        .unwrap_or("subfolder");

    match value {
        RecipeValue::Pdf { bytes, stem } => {
            let final_stem = format_recipe_filename(pattern, &stem, counter);
            let file_name = format!("{}.pdf", final_stem);
            let file_size = bytes.len() as u64;
            let mut primary_path = String::new();
            let mut exported_path = None;

            if destination != "folder" || export_dir.is_none() {
                let (saved_path, _) =
                    save_working_pdf(app, None, Some(file_name.clone()), None, &bytes)?;
                primary_path = saved_path;
            }
            if matches!(destination, "folder" | "both") {
                if let Some(dir_str) = export_dir {
                    let dir = PathBuf::from(dir_str);
                    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
                    let target = unique_file_path(&dir, &final_stem, "pdf");
                    atomic_write_file(&target, &bytes)?;
                    let exp_str = target.to_string_lossy().to_string();
                    if primary_path.is_empty() {
                        primary_path = exp_str.clone();
                    }
                    exported_path = Some(exp_str);
                }
            }

            Ok((
                RecipeRunOutput {
                    file_path: primary_path,
                    file_name,
                    tool: "pdf".to_string(),
                    file_size,
                    exported_path,
                },
                counter + 1,
            ))
        }
        RecipeValue::HtmlDoc { html, stem } => {
            let final_stem = sanitize_doc_title(&format_recipe_filename(pattern, &stem, counter));
            let docs_dir = get_solstice_docs_dir(app);
            let doc_path = get_unique_doc_path(&docs_dir, &final_stem, "html", None);
            atomic_write_file(&doc_path, html.as_bytes())?;
            let file_name = doc_path
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_else(|| format!("{}.html", final_stem));
            let file_size = html.len() as u64;

            let mut exported_path = None;
            if matches!(destination, "folder" | "both") {
                if let Some(dir_str) = export_dir {
                    let dir = PathBuf::from(dir_str);
                    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
                    let target = unique_file_path(&dir, &final_stem, "html");
                    atomic_write_file(&target, html.as_bytes())?;
                    exported_path = Some(target.to_string_lossy().to_string());
                }
            }

            Ok((
                RecipeRunOutput {
                    file_path: doc_path.to_string_lossy().to_string(),
                    file_name,
                    tool: "docs".to_string(),
                    file_size,
                    exported_path,
                },
                counter + 1,
            ))
        }
        RecipeValue::Images { items, batch_stem } => {
            if items.is_empty() {
                return Err("No output images were created.".to_string());
            }
            let use_custom = matches!(destination, "folder" | "both") && export_dir.is_some();
            let base_dir = if use_custom {
                PathBuf::from(export_dir.unwrap())
            } else {
                get_solstice_recipes_dir(app).join("Outputs")
            };

            let folder_label = sanitize_output_stem(&batch_stem);
            let target_dir = if image_folder_mode == "direct" && items.len() >= 1 {
                base_dir.clone()
            } else {
                unique_dir_path(&base_dir, &folder_label)
            };
            fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

            let extra_solstice_dir = if destination == "both" && export_dir.is_some() {
                let d = unique_dir_path(&get_solstice_recipes_dir(app).join("Outputs"), &folder_label);
                let _ = fs::create_dir_all(&d);
                Some(d)
            } else {
                None
            };

            let uses_counter = pattern.contains("{counter");
            let mut cur_counter = counter;
            let mut total_bytes = 0u64;
            let mut saved_paths = Vec::with_capacity(items.len());

            for item in &items {
                let ext = item
                    .path
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("png");
                let out_stem = format_recipe_filename(pattern, &item.orig_stem, cur_counter);
                let dst = unique_file_path(&target_dir, &out_stem, ext);
                fs::copy(&item.path, &dst).map_err(|e| format!("Failed saving image: {}", e))?;
                total_bytes += fs::metadata(&dst).map(|m| m.len()).unwrap_or(0);
                if let Some(ref copy_dir) = extra_solstice_dir {
                    let mirror = unique_file_path(copy_dir, &out_stem, ext);
                    let _ = fs::copy(&item.path, &mirror);
                }
                saved_paths.push(dst);
                if uses_counter {
                    cur_counter += 1;
                }
            }

            let next_counter = if uses_counter { cur_counter } else { counter + 1 };

            if saved_paths.len() == 1 {
                let single = &saved_paths[0];
                let fname = single
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_else(|| format!("{}.png", folder_label));
                let full_str = single.to_string_lossy().to_string();
                Ok((
                    RecipeRunOutput {
                        file_path: full_str.clone(),
                        file_name: fname,
                        tool: "photo".to_string(),
                        file_size: total_bytes,
                        exported_path: if use_custom { Some(full_str) } else { None },
                    },
                    next_counter,
                ))
            } else {
                let dir_str = target_dir.to_string_lossy().to_string();
                let display_name = target_dir
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or(&folder_label);
                Ok((
                    RecipeRunOutput {
                        file_path: dir_str.clone(),
                        file_name: format!("{} ({} images)", display_name, saved_paths.len()),
                        tool: "folder".to_string(),
                        file_size: total_bytes,
                        exported_path: if use_custom { Some(dir_str) } else { None },
                    },
                    next_counter,
                ))
            }
        }
        RecipeValue::PdfBatch { .. } => {
            Err("Connect a Merge PDFs step before saving multiple PDFs together.".to_string())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn natural_sorting_orders_numbered_files_intuitively() {
        let mut names = vec!["img_10.png", "img_2.png", "img_1.png", "img_20.png", "img_3.png"];
        names.sort_by(|a, b| natural_cmp(a, b));
        assert_eq!(names, vec!["img_1.png", "img_2.png", "img_3.png", "img_10.png", "img_20.png"]);
    }

    #[test]
    fn expands_nested_folders_and_skips_hidden_and_unsupported_files() {
        let root = std::env::temp_dir().join(format!("solstice-recipe-expand-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let sub = root.join("nested");
        fs::create_dir_all(&sub).unwrap();
        fs::write(root.join("shot_10.png"), b"png").unwrap();
        fs::write(root.join("shot_2.png"), b"png").unwrap();
        fs::write(root.join(".hidden.png"), b"png").unwrap();
        fs::write(root.join("notes.txt"), b"txt").unwrap();
        fs::write(sub.join("a_1.jpg"), b"jpg").unwrap();

        let (files, folder_label) = expand_input_paths(&[root.to_string_lossy().to_string()]);
        assert!(folder_label.is_some());
        let file_names: Vec<String> = files
            .iter()
            .filter_map(|p| p.file_name().and_then(|n| n.to_str()).map(|s| s.to_string()))
            .collect();
        assert_eq!(file_names, vec!["a_1.jpg", "shot_2.png", "shot_10.png"]);

        let _ = fs::remove_dir_all(&root);
    }
}
