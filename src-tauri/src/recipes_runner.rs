use crate::docs_engine::{get_solstice_docs_dir, get_unique_doc_path, sanitize_doc_title};
use crate::pdf_annotation_store::atomic_write_file;
use crate::pdf_engine::save_working_pdf;
use crate::recipes_steps::{execute_recipe_step, RecipeValue};
use crate::recipes_store::{
    format_recipe_filename, get_solstice_recipes_dir, save_recipe_in_dir,
};
use crate::recipes_types::{
    RecipeDefinition, RecipeNode, RecipeProgressEvent, RecipeRunOutput, RecipeRunResult,
};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

fn emit_progress(
    app: &AppHandle,
    run_id: &str,
    node_id: &str,
    status: &str,
    detail: &str,
    item_index: usize,
    item_total: usize,
) {
    let _ = app.emit(
        "recipe-run-progress",
        RecipeProgressEvent {
            run_id: run_id.to_string(),
            node_id: node_id.to_string(),
            status: status.to_string(),
            detail: detail.to_string(),
            item_index,
            item_total,
        },
    );
}

/// Walks connected nodes starting from `input_files` in linear execution order.
pub fn resolve_execution_chain(recipe: &RecipeDefinition) -> Result<Vec<RecipeNode>, String> {
    let node_map: HashMap<&str, &RecipeNode> =
        recipe.nodes.iter().map(|n| (n.id.as_str(), n)).collect();

    let Some(start) = recipe.nodes.iter().find(|n| n.kind == "input_files") else {
        return Err("Add an Input Files node to start your recipe.".to_string());
    };

    let mut chain = Vec::new();
    let mut visited = HashSet::new();
    let mut current = start;

    loop {
        if !visited.insert(current.id.as_str()) {
            return Err("Your recipe has a loop in its connections. Remove the cycle to run it.".to_string());
        }
        chain.push(current.clone());
        let next_edge = recipe.edges.iter().find(|e| e.from_node == current.id);
        match next_edge.and_then(|e| node_map.get(e.to_node.as_str()).copied()) {
            Some(next_node) => current = next_node,
            None => break,
        }
    }

    if chain.len() < 2 {
        return Err("Connect at least one step after Input Files to run this recipe.".to_string());
    }
    Ok(chain)
}

fn is_image_path(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .as_deref(),
        Some("png" | "jpg" | "jpeg" | "webp" | "bmp" | "gif")
    )
}

fn is_pdf_path(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .as_deref(),
        Some("pdf")
    )
}

fn save_recipe_output(
    app: &AppHandle,
    value: RecipeValue,
    output_node: Option<&RecipeNode>,
    counter: u32,
) -> Result<RecipeRunOutput, String> {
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

            Ok(RecipeRunOutput {
                file_path: primary_path,
                file_name,
                tool: "pdf".to_string(),
                file_size,
                exported_path,
            })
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

            Ok(RecipeRunOutput {
                file_path: doc_path.to_string_lossy().to_string(),
                file_name,
                tool: "docs".to_string(),
                file_size,
                exported_path,
            })
        }
        RecipeValue::Images { files, stem } => {
            let folder_stem = format_recipe_filename(pattern, &stem, counter);
            let base_dir = if let Some(dir_str) = export_dir {
                PathBuf::from(dir_str)
            } else {
                get_solstice_recipes_dir(app).join("Outputs")
            };
            let target_dir = base_dir.join(&folder_stem);
            fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;
            let mut total_bytes = 0u64;
            for src in &files {
                if let Some(name) = src.file_name() {
                    let dst = target_dir.join(name);
                    fs::copy(src, &dst).map_err(|e| e.to_string())?;
                    total_bytes += fs::metadata(&dst).map(|m| m.len()).unwrap_or(0);
                }
            }
            Ok(RecipeRunOutput {
                file_path: target_dir.to_string_lossy().to_string(),
                file_name: format!("{} ({} images)", folder_stem, files.len()),
                tool: "folder".to_string(),
                file_size: total_bytes,
                exported_path: Some(target_dir.to_string_lossy().to_string()),
            })
        }
        RecipeValue::PdfBatch { .. } => {
            Err("Connect a Merge PDFs step before saving multiple PDFs together.".to_string())
        }
    }
}

fn unique_file_path(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let first = dir.join(format!("{}.{}", stem, ext));
    if !first.exists() {
        return first;
    }
    for n in 2..999 {
        let candidate = dir.join(format!("{} ({}).{}", stem, n, ext));
        if !candidate.exists() {
            return candidate;
        }
    }
    first
}

pub fn execute_recipe_sync(
    app: &AppHandle,
    mut recipe: RecipeDefinition,
    input_paths: Vec<String>,
    run_id: &str,
) -> RecipeRunResult {
    let chain = match resolve_execution_chain(&recipe) {
        Ok(c) => c,
        Err(err) => {
            return RecipeRunResult {
                success: false,
                outputs: vec![],
                next_counter: recipe.next_counter,
                error: Some(err),
            }
        }
    };

    if input_paths.is_empty() {
        return RecipeRunResult {
            success: false,
            outputs: vec![],
            next_counter: recipe.next_counter,
            error: Some("Pick or drop at least one file to run this recipe.".to_string()),
        };
    }

    let paths: Vec<PathBuf> = input_paths.into_iter().map(PathBuf::from).collect();
    let has_merge = chain.iter().any(|n| n.kind == "pdf_merge");
    let all_images = paths.iter().all(|p| is_image_path(p));

    // Build work batches:
    // - All images -> 1 Images batch (great for Images -> PDF)
    // - Contains pdf_merge -> 1 PdfBatch
    // - Otherwise -> 1 run per input PDF (e.g. drop 5 PDFs -> DPP 1..DPP 5!)
    let batches: Vec<RecipeValue> = if all_images {
        let stem = paths[0]
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("Images")
            .to_string();
        vec![RecipeValue::Images {
            files: paths.clone(),
            stem,
        }]
    } else if has_merge {
        let mut items = Vec::new();
        for p in &paths {
            if !is_pdf_path(p) {
                continue;
            }
            let bytes = match fs::read(p) {
                Ok(b) => b,
                Err(e) => {
                    return RecipeRunResult {
                        success: false,
                        outputs: vec![],
                        next_counter: recipe.next_counter,
                        error: Some(format!("Failed reading {}: {}", p.display(), e)),
                    }
                }
            };
            let stem = p
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Merged")
                .to_string();
            items.push((bytes, stem));
        }
        vec![RecipeValue::PdfBatch { items }]
    } else {
        let mut list = Vec::new();
        for p in &paths {
            if is_pdf_path(p) {
                let bytes = match fs::read(p) {
                    Ok(b) => b,
                    Err(e) => {
                        return RecipeRunResult {
                            success: false,
                            outputs: vec![],
                            next_counter: recipe.next_counter,
                            error: Some(format!("Failed reading {}: {}", p.display(), e)),
                        }
                    }
                };
                let stem = p
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Document")
                    .to_string();
                list.push(RecipeValue::Pdf { bytes, stem });
            }
        }
        list
    };

    if batches.is_empty() {
        return RecipeRunResult {
            success: false,
            outputs: vec![],
            next_counter: recipe.next_counter,
            error: Some("No compatible PDF or image files were found in your selection.".to_string()),
        };
    }

    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let temp_work = std::env::temp_dir().join(format!("solstice-recipe-run-{}", ts));
    let _ = fs::create_dir_all(&temp_work);

    let total_batches = batches.len();
    let mut outputs = Vec::new();
    let mut counter = recipe.next_counter.max(1);

    for (batch_idx, initial_val) in batches.into_iter().enumerate() {
        let item_work = temp_work.join(format!("item-{}", batch_idx));
        let _ = fs::create_dir_all(&item_work);

        emit_progress(app, run_id, &chain[0].id, "done", "Loaded input", batch_idx + 1, total_batches);

        let mut current_val = initial_val;
        let mut output_node: Option<&RecipeNode> = None;

        for node in chain.iter().skip(1) {
            if node.kind == "output_save" {
                output_node = Some(node);
                emit_progress(app, run_id, &node.id, "running", "Saving file...", batch_idx + 1, total_batches);
                break;
            }
            emit_progress(app, run_id, &node.id, "running", "Running...", batch_idx + 1, total_batches);
            match execute_recipe_step(Some(app), &node.kind, &node.config, current_val, &item_work) {
                Ok(next_val) => {
                    current_val = next_val;
                    emit_progress(app, run_id, &node.id, "done", "Done", batch_idx + 1, total_batches);
                }
                Err(err) => {
                    emit_progress(app, run_id, &node.id, "error", &err, batch_idx + 1, total_batches);
                    let _ = fs::remove_dir_all(&temp_work);
                    return RecipeRunResult {
                        success: false,
                        outputs,
                        next_counter: counter,
                        error: Some(err),
                    };
                }
            }
        }

        match save_recipe_output(app, current_val, output_node, counter) {
            Ok(out) => {
                if let Some(on) = output_node {
                    emit_progress(app, run_id, &on.id, "done", &out.file_name, batch_idx + 1, total_batches);
                }
                outputs.push(out);
                counter += 1;
            }
            Err(err) => {
                if let Some(on) = output_node {
                    emit_progress(app, run_id, &on.id, "error", &err, batch_idx + 1, total_batches);
                }
                let _ = fs::remove_dir_all(&temp_work);
                return RecipeRunResult {
                    success: false,
                    outputs,
                    next_counter: counter,
                    error: Some(err),
                };
            }
        }
    }

    let _ = fs::remove_dir_all(&temp_work);

    // Persist incremented counter & run count back to disk cleanly
    recipe.next_counter = counter;
    recipe.run_count = recipe.run_count.saturating_add(1);
    recipe.updated_at = ts as u64;
    let recipes_dir = get_solstice_recipes_dir(app);
    let _ = save_recipe_in_dir(&recipes_dir, &recipe);

    RecipeRunResult {
        success: true,
        outputs,
        next_counter: counter,
        error: None,
    }
}
