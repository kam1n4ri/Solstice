use crate::pdf_annotation_store::atomic_write_file;
use crate::recipes_types::RecipeDefinition;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

pub fn get_solstice_recipes_dir(app: &AppHandle) -> PathBuf {
    let docs = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = docs.join("Solstice").join("Recipes");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn sanitize_recipe_id(raw: &str) -> Result<String, String> {
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if cleaned.is_empty() || cleaned.len() > 80 {
        return Err("Invalid recipe identifier.".to_string());
    }
    Ok(cleaned)
}

pub fn list_recipes_in_dir(dir: &Path) -> Vec<RecipeDefinition> {
    let mut items = Vec::new();
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) == Some("json") {
                if let Ok(raw) = fs::read_to_string(&path) {
                    if let Ok(recipe) = serde_json::from_str::<RecipeDefinition>(&raw) {
                        items.push(recipe);
                    }
                }
            }
        }
    }
    items.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    items
}

pub fn save_recipe_in_dir(dir: &Path, recipe: &RecipeDefinition) -> Result<(), String> {
    let safe_id = sanitize_recipe_id(&recipe.id)?;
    let path = dir.join(format!("{}.json", safe_id));
    let json = serde_json::to_vec_pretty(recipe).map_err(|e| e.to_string())?;
    atomic_write_file(&path, &json)
}

pub fn delete_recipe_in_dir(dir: &Path, recipe_id: &str) -> Result<(), String> {
    let safe_id = sanitize_recipe_id(recipe_id)?;
    let path = dir.join(format!("{}.json", safe_id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn today_ymd() -> String {
    // Simple UTC YYYY-MM-DD without adding chrono dependency
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let days = (secs / 86_400) as i64;
    // Civil date from days since 1970-01-01 (Howard Hinnant's algorithm)
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };
    format!("{:04}-{:02}-{:02}", year, m, d)
}

pub fn sanitize_output_stem(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "Output".to_string()
    } else {
        trimmed.to_string()
    }
}

/// Expands user naming patterns like `DPP {counter}`, `DPP {counter:02}`, `{name} - Clean`, `{date}`.
pub fn format_recipe_filename(pattern: &str, original_stem: &str, counter: u32) -> String {
    let base = pattern.trim();
    if base.is_empty() {
        return sanitize_output_stem(original_stem);
    }
    let out = base
        .replace("{counter:03}", &format!("{:03}", counter))
        .replace("{counter:02}", &format!("{:02}", counter))
        .replace("{counter}", &counter.to_string())
        .replace("{name}", original_stem)
        .replace("{date}", &today_ymd());
    sanitize_output_stem(&out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_counter_and_name_patterns_cleanly() {
        assert_eq!(format_recipe_filename("DPP {counter}", "sheet", 1), "DPP 1");
        assert_eq!(format_recipe_filename("DPP {counter:02}", "sheet", 4), "DPP 04");
        assert_eq!(
            format_recipe_filename("{name} - Visual", "Chapter 3", 2),
            "Chapter 3 - Visual"
        );
        assert_eq!(format_recipe_filename("   ", "Original", 1), "Original");
    }

    #[test]
    fn saves_lists_and_deletes_recipes_atomically() {
        let dir = std::env::temp_dir().join(format!("solstice-recipe-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let rec = RecipeDefinition {
            id: "rec_1".to_string(),
            name: "DPP Flow".to_string(),
            description: "PDF to images to PDF".to_string(),
            nodes: vec![],
            edges: vec![],
            next_counter: 3,
            run_count: 2,
            created_at: 100,
            updated_at: 200,
        };
        save_recipe_in_dir(&dir, &rec).unwrap();
        let loaded = list_recipes_in_dir(&dir);
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0].next_counter, 3);

        delete_recipe_in_dir(&dir, "rec_1").unwrap();
        assert!(list_recipes_in_dir(&dir).is_empty());
        let _ = fs::remove_dir_all(&dir);
    }
}
