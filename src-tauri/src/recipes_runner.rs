use crate::recipes_io::{
    expand_input_paths, is_image_path, is_pdf_path, save_recipe_output,
};
use crate::recipes_steps::{execute_recipe_step, RecipeImageItem, RecipeValue, StepRunCtx};
use crate::recipes_store::{get_solstice_recipes_dir, save_recipe_in_dir};
use crate::recipes_types::{
    RecipeDefinition, RecipeNode, RecipeProgressEvent, RecipeRunResult,
};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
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
    percent: Option<f64>,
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
            percent: percent.map(|p| (p.clamp(0.0, 100.0) * 10.0).round() / 10.0),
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
            return Err(
                "Your recipe has a loop in its connections. Remove the cycle to run it."
                    .to_string(),
            );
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

fn is_canceled_err(err: &str, cancel_flag: &Arc<AtomicBool>) -> bool {
    cancel_flag.load(Ordering::SeqCst) || err.eq_ignore_ascii_case("canceled.")
}

pub fn execute_recipe_sync(
    app: &AppHandle,
    mut recipe: RecipeDefinition,
    input_paths: Vec<String>,
    run_id: &str,
    cancel_flag: Arc<AtomicBool>,
) -> RecipeRunResult {
    let chain = match resolve_execution_chain(&recipe) {
        Ok(c) => c,
        Err(err) => {
            return RecipeRunResult {
                success: false,
                outputs: vec![],
                next_counter: recipe.next_counter,
                canceled: false,
                error: Some(err),
            }
        }
    };

    if input_paths.is_empty() {
        return RecipeRunResult {
            success: false,
            outputs: vec![],
            next_counter: recipe.next_counter,
            canceled: false,
            error: Some("Pick or drop at least one file or folder to run this recipe.".to_string()),
        };
    }

    let (paths, dropped_folder_label) = expand_input_paths(&input_paths);
    if paths.is_empty() {
        return RecipeRunResult {
            success: false,
            outputs: vec![],
            next_counter: recipe.next_counter,
            canceled: false,
            error: Some("No compatible PDF or image files were found in your selection.".to_string()),
        };
    }

    let has_merge = chain.iter().any(|n| n.kind == "pdf_merge");
    let first_step_kind = chain.get(1).map(|n| n.kind.as_str()).unwrap_or("");
    let expects_images = matches!(
        first_step_kind,
        "photo_ai_upscale" | "image_stamp_logo" | "image_convert" | "images_to_pdf"
    );

    let image_paths: Vec<_> = paths.iter().filter(|p| is_image_path(p)).cloned().collect();
    let pdf_paths: Vec<_> = paths.iter().filter(|p| is_pdf_path(p)).cloned().collect();

    let batches: Vec<RecipeValue> = if !image_paths.is_empty() && (expects_images || pdf_paths.is_empty()) {
        let batch_stem = dropped_folder_label.unwrap_or_else(|| {
            if image_paths.len() == 1 {
                image_paths[0]
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Image")
                    .to_string()
            } else {
                recipe.name.trim().to_string()
            }
        });
        let items = image_paths
            .into_iter()
            .map(|p| {
                let orig_stem = p
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Image")
                    .to_string();
                RecipeImageItem { path: p, orig_stem }
            })
            .collect();
        vec![RecipeValue::Images { items, batch_stem }]
    } else if has_merge {
        let mut items = Vec::new();
        for p in &pdf_paths {
            let bytes = match fs::read(p) {
                Ok(b) => b,
                Err(e) => {
                    return RecipeRunResult {
                        success: false,
                        outputs: vec![],
                        next_counter: recipe.next_counter,
                        canceled: false,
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
        if items.is_empty() {
            vec![]
        } else {
            vec![RecipeValue::PdfBatch { items }]
        }
    } else {
        let mut list = Vec::new();
        for p in &pdf_paths {
            let bytes = match fs::read(p) {
                Ok(b) => b,
                Err(e) => {
                    return RecipeRunResult {
                        success: false,
                        outputs: vec![],
                        next_counter: recipe.next_counter,
                        canceled: false,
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
        list
    };

    if batches.is_empty() {
        return RecipeRunResult {
            success: false,
            outputs: vec![],
            next_counter: recipe.next_counter,
            canceled: false,
            error: Some(if expects_images {
                "This recipe expects image files (PNG, JPG, WebP, TIFF, BMP, GIF).".to_string()
            } else {
                "No compatible PDF or image files were found in your selection.".to_string()
            }),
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
        if cancel_flag.load(Ordering::SeqCst) {
            let _ = fs::remove_dir_all(&temp_work);
            return RecipeRunResult {
                success: false,
                outputs,
                next_counter: counter,
                canceled: true,
                error: None,
            };
        }

        let item_work = temp_work.join(format!("item-{}", batch_idx));
        let _ = fs::create_dir_all(&item_work);

        let loaded_detail = match &initial_val {
            RecipeValue::Images { items, .. } => format!(
                "{} {}",
                items.len(),
                if items.len() == 1 { "image" } else { "images" }
            ),
            RecipeValue::PdfBatch { items } => format!("{} PDFs", items.len()),
            RecipeValue::Pdf { stem, .. } => stem.clone(),
            RecipeValue::HtmlDoc { stem, .. } => stem.clone(),
        };
        emit_progress(
            app,
            run_id,
            &chain[0].id,
            "done",
            &loaded_detail,
            batch_idx + 1,
            total_batches,
            Some(100.0),
        );

        let mut current_val = initial_val;
        let mut output_node: Option<&RecipeNode> = None;

        for node in chain.iter().skip(1) {
            if cancel_flag.load(Ordering::SeqCst) {
                let _ = fs::remove_dir_all(&temp_work);
                return RecipeRunResult {
                    success: false,
                    outputs,
                    next_counter: counter,
                    canceled: true,
                    error: None,
                };
            }

            if node.kind == "output_save" {
                output_node = Some(node);
                emit_progress(
                    app,
                    run_id,
                    &node.id,
                    "running",
                    "Saving output...",
                    batch_idx + 1,
                    total_batches,
                    Some(95.0),
                );
                break;
            }

            emit_progress(
                app,
                run_id,
                &node.id,
                "running",
                "Working...",
                batch_idx + 1,
                total_batches,
                Some(5.0),
            );

            let app_cb = app.clone();
            let run_id_cb = run_id.to_string();
            let node_id_cb = node.id.clone();
            let ctx = StepRunCtx {
                app: Some(app),
                cancel_flag: &cancel_flag,
                on_progress: Arc::new(move |pct, detail| {
                    emit_progress(
                        &app_cb,
                        &run_id_cb,
                        &node_id_cb,
                        "running",
                        detail,
                        batch_idx + 1,
                        total_batches,
                        Some(pct),
                    );
                }),
            };

            match execute_recipe_step(&ctx, &node.kind, &node.config, current_val, &item_work) {
                Ok(next_val) => {
                    current_val = next_val;
                    emit_progress(
                        app,
                        run_id,
                        &node.id,
                        "done",
                        "Done",
                        batch_idx + 1,
                        total_batches,
                        Some(100.0),
                    );
                }
                Err(err) => {
                    let canceled = is_canceled_err(&err, &cancel_flag);
                    emit_progress(
                        app,
                        run_id,
                        &node.id,
                        if canceled { "canceled" } else { "error" },
                        if canceled { "Canceled" } else { &err },
                        batch_idx + 1,
                        total_batches,
                        None,
                    );
                    let _ = fs::remove_dir_all(&temp_work);
                    return RecipeRunResult {
                        success: false,
                        outputs,
                        next_counter: counter,
                        canceled,
                        error: if canceled { None } else { Some(err) },
                    };
                }
            }
        }

        if cancel_flag.load(Ordering::SeqCst) {
            let _ = fs::remove_dir_all(&temp_work);
            return RecipeRunResult {
                success: false,
                outputs,
                next_counter: counter,
                canceled: true,
                error: None,
            };
        }

        match save_recipe_output(app, current_val, output_node, counter) {
            Ok((out, next_counter)) => {
                if let Some(on) = output_node {
                    emit_progress(
                        app,
                        run_id,
                        &on.id,
                        "done",
                        &out.file_name,
                        batch_idx + 1,
                        total_batches,
                        Some(100.0),
                    );
                }
                outputs.push(out);
                counter = next_counter;
            }
            Err(err) => {
                if let Some(on) = output_node {
                    emit_progress(
                        app,
                        run_id,
                        &on.id,
                        "error",
                        &err,
                        batch_idx + 1,
                        total_batches,
                        None,
                    );
                }
                let _ = fs::remove_dir_all(&temp_work);
                return RecipeRunResult {
                    success: false,
                    outputs,
                    next_counter: counter,
                    canceled: false,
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
        canceled: false,
        error: None,
    }
}
