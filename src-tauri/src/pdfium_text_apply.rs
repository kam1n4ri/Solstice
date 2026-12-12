use crate::pdfium_engine::bind_pdfium;
use crate::pdfium_fonts::load_or_get_font_token;
use crate::pdfium_text_helpers::{
    detect_font_family, is_weight_bold, page_base_box, parse_pdf_color, wrap_text_lines,
    PdfTextEditOperation,
};
use pdfium_render::prelude::*;
use std::collections::{HashMap, HashSet};
use tauri::AppHandle;

struct PreservedCharRun {
    origin_x: f32,
    origin_y: f32,
    last_right: f32,
    text: String,
    font_size: f32,
    font_family: String,
    bold: bool,
    italic: bool,
    color: PdfColor,
}

fn rects_overlap(a: &PdfRect, b: &PdfRect) -> bool {
    a.left().value < b.right().value
        && a.right().value > b.left().value
        && a.bottom().value < b.top().value
        && a.top().value > b.bottom().value
}

fn point_in_rect(cx: f32, cy: f32, outer: &PdfRect, pad_x: f32, pad_y: f32) -> bool {
    cx >= outer.left().value - pad_x
        && cx <= outer.right().value + pad_x
        && cy >= outer.bottom().value - pad_y
        && cy <= outer.top().value + pad_y
}

fn build_edit_rects(
    edit: &PdfTextEditOperation,
    box_left: f32,
    box_bottom: f32,
    box_w: f32,
    box_h: f32,
) -> Vec<PdfRect> {
    if !edit.orig_line_rects.is_empty() {
        return edit
            .orig_line_rects
            .iter()
            .map(|r| {
                let left = box_left + r.x_ratio * box_w;
                let right = left + (r.width_ratio * box_w).max(4.0);
                let top = box_bottom + box_h - r.y_ratio * box_h;
                let bottom = top - (r.height_ratio * box_h).max(4.0);
                PdfRect::new_from_values(bottom, left, top, right)
            })
            .collect();
    }
    let left = box_left + edit.orig_x_ratio * box_w;
    let right = left + (edit.orig_width_ratio * box_w).max(4.0);
    let top = box_bottom + box_h - edit.orig_y_ratio * box_h;
    let bottom = top - (edit.orig_height_ratio * box_h).max(4.0);
    vec![PdfRect::new_from_values(bottom, left, top, right)]
}

fn split_overlapping_text_object(
    text_obj: &PdfPageTextObject<'_>,
    text_page: &PdfPageText<'_>,
    all_edit_rects: &[(usize, PdfRect, f32)],
) -> (bool, Vec<PreservedCharRun>) {
    let Ok(chars) = text_page.chars_for_object(text_obj) else {
        return (false, Vec::new());
    };

    let mut any_removed = false;
    let mut kept_runs: Vec<PreservedCharRun> = Vec::new();
    let mut current: Option<PreservedCharRun> = None;

    for ch in chars.iter() {
        let Some(u) = ch.unicode_char() else { continue };
        let Ok(bounds) = ch.loose_bounds().or_else(|_| ch.tight_bounds()) else {
            continue;
        };
        let cx = (bounds.left().value + bounds.right().value) * 0.5;
        let cy = (bounds.bottom().value + bounds.top().value) * 0.5;

        let in_edit = all_edit_rects
            .iter()
            .any(|(_, rect, fs)| point_in_rect(cx, cy, rect, (fs * 0.22).max(1.5), 1.5));

        if in_edit {
            if !u.is_whitespace() {
                any_removed = true;
            }
            if let Some(run) = current.take() {
                if !run.text.trim().is_empty() {
                    kept_runs.push(run);
                }
            }
        } else {
            let (ox, oy) = ch
                .origin()
                .map(|(x, y)| (x.value, y.value))
                .unwrap_or((bounds.left().value, bounds.bottom().value));
            let fs = ch.scaled_font_size().value.clamp(4.0, 144.0);
            let fname = ch.font_name();
            let fam = detect_font_family(&ch, &fname);
            let bold = is_weight_bold(ch.font_weight(), &fname);
            let italic = ch.font_is_italic() || fname.to_ascii_lowercase().contains("italic");
            let color = ch.fill_color().unwrap_or(PdfColor::new(20, 20, 22, 255));

            let can_append = current.as_ref().map_or(false, |r| {
                let horiz_gap = bounds.left().value - r.last_right;
                (r.origin_y - oy).abs() <= fs * 0.35
                    && horiz_gap >= -fs * 0.45
                    && horiz_gap <= fs * 1.1
                    && r.font_family == fam
                    && r.bold == bold
                    && r.italic == italic
                    && r.color.red() == color.red()
                    && r.color.green() == color.green()
                    && r.color.blue() == color.blue()
                    && (r.font_size - fs).abs() <= 1.0
            });
            if can_append {
                if let Some(run) = current.as_mut() {
                    run.text.push(u);
                    run.last_right = run.last_right.max(bounds.right().value);
                }
            } else {
                if let Some(run) = current.take() {
                    if !run.text.trim().is_empty() {
                        kept_runs.push(run);
                    }
                }
                if !u.is_whitespace() {
                    current = Some(PreservedCharRun {
                        origin_x: ox,
                        origin_y: oy,
                        last_right: bounds.right().value,
                        text: u.to_string(),
                        font_size: fs,
                        font_family: fam,
                        bold,
                        italic,
                        color,
                    });
                }
            }
        }
    }

    if let Some(run) = current {
        if !run.text.trim().is_empty() {
            kept_runs.push(run);
        }
    }

    (any_removed, kept_runs)
}

/// Applies non-destructive text edits into native PDF vector content via PDFium:
/// splits partially overlapping objects at the character level to preserve neighboring text,
/// embeds bundled Unicode TrueType fonts (Greek/math/currency safe), and matches exact baselines.
pub fn apply_text_edits(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
    edits: &[PdfTextEditOperation],
) -> Result<Vec<u8>, String> {
    if edits.is_empty() {
        return Ok(pdf_bytes.to_vec());
    }

    let pdfium = bind_pdfium(app)?;
    let mut document = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Failed to open PDF to apply text edits: {:?}", e))?;

    let mut font_cache: HashMap<(&'static str, bool, bool), PdfFontToken> = HashMap::new();
    for edit in edits {
        load_or_get_font_token(app, &mut document, &mut font_cache, &edit.font_family, edit.bold, edit.italic);
    }

    let mut by_page: HashMap<usize, Vec<&PdfTextEditOperation>> = HashMap::new();
    for edit in edits {
        by_page.entry(edit.page_number).or_default().push(edit);
    }

    let total_pages = document.pages().len() as usize;
    for (page_num, page_edits) in by_page {
        if page_num == 0 || page_num > total_pages {
            continue;
        }

        // First inspect page objects & any preserved partial-object neighbor runs
        let (box_left, box_bottom, box_w, box_h, edit_rects_by_idx, remove_indices, preserved_runs, needs_cover) = {
            let page = document
                .pages()
                .get((page_num - 1) as i32)
                .map_err(|e| format!("Failed to access page {}: {:?}", page_num, e))?;
            let (bl, bb, bw, bh) = page_base_box(&page);

            let edit_rects_by_idx: Vec<Vec<PdfRect>> = page_edits
                .iter()
                .map(|e| build_edit_rects(e, bl, bb, bw, bh))
                .collect();

            let flat_rects: Vec<(usize, PdfRect, f32)> = edit_rects_by_idx
                .iter()
                .enumerate()
                .flat_map(|(i, list)| {
                    let fs = page_edits[i].font_size;
                    list.iter().map(move |r| (i, *r, fs))
                })
                .collect();

            let text_page = page.text().ok();
            let mut remove_indices: HashSet<usize> = HashSet::new();
            let mut preserved_runs: Vec<PreservedCharRun> = Vec::new();
            let mut needs_cover = vec![false; page_edits.len()];

            for (obj_idx, obj) in page.objects().iter().enumerate() {
                let Ok(obj_quads) = obj.bounds() else { continue };
                let obj_bounds = obj_quads.to_rect();

                match obj.object_type() {
                    PdfPageObjectType::Text => {
                        let overlaps_any = flat_rects.iter().any(|(_, r, _)| rects_overlap(r, &obj_bounds));
                        if !overlaps_any {
                            continue;
                        }
                        if let (Some(tp), Some(tobj)) = (text_page.as_ref(), obj.as_text_object()) {
                            let (removed_any, kept) =
                                split_overlapping_text_object(tobj, tp, &flat_rects);
                            if removed_any {
                                remove_indices.insert(obj_idx);
                                preserved_runs.extend(kept);
                            } else {
                                // Custom-encoded font with no Unicode char map: cover safely instead of double-printing
                                for (i, r, _) in &flat_rects {
                                    if rects_overlap(r, &obj_bounds) {
                                        needs_cover[*i] = true;
                                    }
                                }
                            }
                        } else {
                            for (i, r, _) in &flat_rects {
                                if rects_overlap(r, &obj_bounds) {
                                    needs_cover[*i] = true;
                                }
                            }
                        }
                    }
                    PdfPageObjectType::Image | PdfPageObjectType::XObjectForm => {
                        for (i, r, _) in &flat_rects {
                            if rects_overlap(r, &obj_bounds) {
                                needs_cover[*i] = true;
                            }
                        }
                    }
                    _ => {}
                }
            }

            (bl, bb, bw, bh, edit_rects_by_idx, remove_indices, preserved_runs, needs_cover)
        };

        // Preload fonts required for any preserved partial-object neighbor runs
        for run in &preserved_runs {
            load_or_get_font_token(
                app,
                &mut document,
                &mut font_cache,
                &run.font_family,
                run.bold,
                run.italic,
            );
        }

        let mut page = document
            .pages()
            .get((page_num - 1) as i32)
            .map_err(|e| format!("Failed to mutate page {}: {:?}", page_num, e))?;

        let mut sorted_removals: Vec<usize> = remove_indices.into_iter().collect();
        sorted_removals.sort_unstable_by(|a, b| b.cmp(a));
        {
            let objects = page.objects_mut();
            for obj_idx in sorted_removals {
                let _ = objects.remove_object_at_index(obj_idx);
            }

            // Re-emit untouched characters from any split multi-word/multi-column objects
            for run in preserved_runs {
                let fam = crate::pdfium_fonts::normalize_family(&run.font_family);
                if let Some(&tok) = font_cache.get(&(fam, run.bold, run.italic)) {
                    if let Ok(mut tobj) = objects.create_text_object(
                        PdfPoints::new(run.origin_x),
                        PdfPoints::new(run.origin_y),
                        run.text,
                        tok,
                        PdfPoints::new(run.font_size),
                    ) {
                        let _ = tobj.set_fill_color(run.color);
                    }
                }
            }

            // Apply fallback covers (only when Image/XObjectForm underneath) + replacement vector text
            for (edit_idx, edit) in page_edits.iter().enumerate() {
                if needs_cover[edit_idx] {
                    let bg = parse_pdf_color(&edit.bg_color, PdfColor::WHITE);
                    for r in &edit_rects_by_idx[edit_idx] {
                        let patch = PdfRect::new_from_values(
                            r.bottom().value - 2.5,
                            r.left().value - 2.0,
                            r.top().value + 2.0,
                            r.right().value + 2.0,
                        );
                        let _ = objects.create_path_object_rect(patch, None, None, Some(bg));
                    }
                }

                if edit.new_text.trim().is_empty() {
                    continue;
                }

                let fam = crate::pdfium_fonts::normalize_family(&edit.font_family);
                let Some(&font_token) = font_cache.get(&(fam, edit.bold, edit.italic)) else {
                    continue;
                };

                let font_size = edit.font_size.clamp(6.0, 96.0);
                let baseline_off = edit.baseline_offset_ratio.unwrap_or(0.84).clamp(0.65, 1.15);
                let line_step = font_size * edit.line_height_ratio.unwrap_or(1.24).clamp(1.0, 2.2);
                let target_x = box_left + edit.x_ratio * box_w;
                let box_top = box_bottom + box_h - edit.y_ratio * box_h;
                let max_w = (edit.width_ratio * box_w).max(font_size * 4.0);
                let fill = parse_pdf_color(&edit.color, PdfColor::new(20, 20, 22, 255));
                let lines = wrap_text_lines(&edit.new_text, max_w, font_size);

                for (line_idx, line) in lines.into_iter().enumerate() {
                    if line.trim().is_empty() {
                        continue;
                    }
                    let baseline_y =
                        box_top - font_size * baseline_off - (line_idx as f32 * line_step);
                    if let Ok(mut tobj) = objects.create_text_object(
                        PdfPoints::new(target_x),
                        PdfPoints::new(baseline_y),
                        line,
                        font_token,
                        PdfPoints::new(font_size),
                    ) {
                        let _ = tobj.set_fill_color(fill);
                    }
                }
            }
        }

        page.regenerate_content()
            .map_err(|e| format!("Failed to regenerate edited PDF page {}: {:?}", page_num, e))?;
    }

    document
        .save_to_bytes()
        .map_err(|e| format!("Failed to save edited PDF bytes: {:?}", e))
}
