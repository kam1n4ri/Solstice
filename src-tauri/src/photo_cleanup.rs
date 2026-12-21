use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime};

use crate::photo_engine::{atomic_write_bytes, preview_file_for_project};

static CLEANUP_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

fn cleanup_lock() -> &'static Mutex<()> {
    CLEANUP_LOCK.get_or_init(|| Mutex::new(()))
}

fn is_solphoto_file(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("solphoto"))
        .unwrap_or(false)
}

fn insert_asset_ref(refs: &mut HashSet<String>, raw_id: &str) {
    let trimmed = raw_id.trim();
    if trimmed.is_empty() || trimmed.starts_with("__live_") {
        return;
    }
    refs.insert(trimmed.to_string());
    if let Some(stem) = Path::new(trimmed).file_stem().and_then(|s| s.to_str()) {
        if !stem.is_empty() {
            refs.insert(stem.to_string());
        }
    }
}

/// Parses a `.solphoto` JSON document and collects every layer & painted-mask asset reference.
/// Returns `None` if the JSON is unreadable or malformed so callers can safely abort pruning.
pub fn collect_referenced_asset_ids(json: &str) -> Option<HashSet<String>> {
    let val: serde_json::Value = serde_json::from_str(json).ok()?;
    let mut refs = HashSet::new();
    if let Some(layers) = val.get("layers").and_then(|l| l.as_array()) {
        for layer in layers {
            if let Some(aid) = layer.get("assetId").and_then(|v| v.as_str()) {
                insert_asset_ref(&mut refs, aid);
            }
            if let Some(maid) = layer
                .get("mask")
                .and_then(|m| m.get("assetId"))
                .and_then(|v| v.as_str())
            {
                insert_asset_ref(&mut refs, maid);
            }
        }
    }
    Some(refs)
}

fn scan_live_projects(photos_dir: &Path) -> Option<(HashSet<String>, HashSet<String>)> {
    let mut referenced_assets = HashSet::new();
    let mut live_preview_stems = HashSet::new();

    let entries = fs::read_dir(photos_dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() || !is_solphoto_file(&path) {
            continue;
        }
        if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
            live_preview_stems.insert(stem.to_string());
        }
        // Fail closed: if ANY live .solphoto cannot be read/parsed, abort pruning
        let raw = fs::read_to_string(&path).ok()?;
        let refs = collect_referenced_asset_ids(&raw)?;
        referenced_assets.extend(refs);
    }

    Some((referenced_assets, live_preview_stems))
}

fn is_file_referenced(file_path: &Path, refs: &HashSet<String>) -> bool {
    if let Some(name) = file_path.file_name().and_then(|s| s.to_str()) {
        if refs.contains(name) {
            return true;
        }
    }
    if let Some(stem) = file_path.file_stem().and_then(|s| s.to_str()) {
        if refs.contains(stem) {
            return true;
        }
    }
    false
}

fn is_older_than(path: &Path, min_age_secs: u64) -> bool {
    if min_age_secs == 0 {
        return true;
    }
    let Ok(meta) = fs::metadata(path) else {
        return false;
    };
    let Ok(modified) = meta.modified() else {
        return false;
    };
    match SystemTime::now().duration_since(modified) {
        Ok(age) => age >= Duration::from_secs(min_age_secs),
        Err(_) => false,
    }
}

fn prune_stale_working_map_entries(photos_dir: &Path) {
    let mp = photos_dir.join(".working_map.json");
    if let Ok(raw) = fs::read_to_string(&mp) {
        if let Ok(mut map) = serde_json::from_str::<HashMap<String, String>>(&raw) {
            let before = map.len();
            map.retain(|_, dest| Path::new(dest).is_file());
            if map.len() != before {
                if let Ok(json) = serde_json::to_vec_pretty(&map) {
                    let _ = atomic_write_bytes(&mp, &json);
                }
            }
        }
    }

    // Remove legacy unused prototype artifacts if still left on disk
    let legacy_map = photos_dir.join(".solstice-photo-map.json");
    if legacy_map.is_file() {
        let _ = fs::remove_file(legacy_map);
    }
    let legacy_thumbs = photos_dir.join(".thumbnails");
    if legacy_thumbs.is_dir() {
        let _ = fs::remove_dir_all(legacy_thumbs);
    }
}

fn prune_assets_and_previews_locked(
    photos_dir: &Path,
    min_age_secs: u64,
    immediate_delete_ids: Option<&HashSet<String>>,
) -> usize {
    let Some((live_assets, live_stems)) = scan_live_projects(photos_dir) else {
        return 0;
    };

    let mut removed = 0usize;
    let assets_dir = photos_dir.join(".assets");
    if let Ok(entries) = fs::read_dir(&assets_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() || is_file_referenced(&path, &live_assets) {
                continue;
            }
            let force_now = immediate_delete_ids
                .map(|ids| is_file_referenced(&path, ids))
                .unwrap_or(false);
            if force_now || is_older_than(&path, min_age_secs) {
                if fs::remove_file(&path).is_ok() {
                    removed += 1;
                }
            }
        }
    }

    let previews_dir = photos_dir.join(".previews");
    if let Ok(entries) = fs::read_dir(&previews_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or("");
            if !live_stems.contains(stem) && is_older_than(&path, min_age_secs) {
                if fs::remove_file(&path).is_ok() {
                    removed += 1;
                }
            }
        }
    }

    prune_stale_working_map_entries(photos_dir);
    removed
}

/// Immediately cleans up hidden assets & preview belonging to a just-deleted `.solphoto` project,
/// plus sweeps any older unreferenced orphans in `Photos/.assets/` and `Photos/.previews/`.
pub fn cleanup_deleted_photo_project(
    photos_dir: &Path,
    deleted_project_path: &Path,
    deleted_project_json: Option<&str>,
) -> usize {
    let Ok(_guard) = cleanup_lock().lock() else {
        return 0;
    };

    let mut removed = 0usize;
    let previews_dir = photos_dir.join(".previews");
    let preview_path = preview_file_for_project(&previews_dir, deleted_project_path);
    if preview_path.is_file() && fs::remove_file(&preview_path).is_ok() {
        removed += 1;
    }

    let deleted_refs = deleted_project_json.and_then(collect_referenced_asset_ids);
    removed += prune_assets_and_previews_locked(photos_dir, 60, deleted_refs.as_ref());
    removed
}

/// Safely removes unreferenced files in `Photos/.assets/` and `Photos/.previews/` older than
/// `min_age_secs`, without touching any asset referenced by an existing `.solphoto` project.
pub fn prune_orphan_photo_assets(photos_dir: &Path, min_age_secs: u64) -> usize {
    let Ok(_guard) = cleanup_lock().lock() else {
        return 0;
    };
    prune_assets_and_previews_locked(photos_dir, min_age_secs, None)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_test_dir(tag: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "solstice_photo_cleanup_{}_{}",
            tag,
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join(".assets")).unwrap();
        fs::create_dir_all(dir.join(".previews")).unwrap();
        dir
    }

    #[test]
    fn delete_project_removes_only_unshared_assets_and_preview() {
        let dir = make_test_dir("delete");
        let assets = dir.join(".assets");
        let previews = dir.join(".previews");

        fs::write(assets.join("asset_shared.png"), b"shared").unwrap();
        fs::write(assets.join("px_only_a.png"), b"only-a").unwrap();
        fs::write(assets.join("mask_only_a.png"), b"mask-a").unwrap();
        fs::write(assets.join("asset_only_b.jpg"), b"only-b").unwrap();
        fs::write(previews.join("ProjA.jpg"), b"prev-a").unwrap();
        fs::write(previews.join("ProjB.jpg"), b"prev-b").unwrap();

        let proj_a_json = r#"{
            "layers": [
                { "assetId": "asset_shared", "mask": { "assetId": "mask_only_a.png" } },
                { "assetId": "px_only_a.png" }
            ]
        }"#;
        let proj_b_json = r#"{
            "layers": [
                { "assetId": "asset_shared" },
                { "assetId": "asset_only_b" }
            ]
        }"#;

        let proj_a = dir.join("ProjA.solphoto");
        let proj_b = dir.join("ProjB.solphoto");
        fs::write(&proj_a, proj_a_json).unwrap();
        fs::write(&proj_b, proj_b_json).unwrap();

        // Delete ProjA and run cleanup
        fs::remove_file(&proj_a).unwrap();
        cleanup_deleted_photo_project(&dir, &proj_a, Some(proj_a_json));

        assert!(!assets.join("px_only_a.png").exists());
        assert!(!assets.join("mask_only_a.png").exists());
        assert!(!previews.join("ProjA.jpg").exists());

        assert!(assets.join("asset_shared.png").exists());
        assert!(assets.join("asset_only_b.jpg").exists());
        assert!(previews.join("ProjB.jpg").exists());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn prune_removes_superseded_strokes_and_aborts_on_corrupt_project() {
        let dir = make_test_dir("prune");
        let assets = dir.join(".assets");

        fs::write(assets.join("px_old_stroke.png"), b"old").unwrap();
        fs::write(assets.join("px_latest_stroke.png"), b"new").unwrap();
        fs::write(
            dir.join("Edit.solphoto"),
            r#"{ "layers": [{ "assetId": "px_latest_stroke.png" }] }"#,
        )
        .unwrap();

        let removed = prune_orphan_photo_assets(&dir, 0);
        assert_eq!(removed, 1);
        assert!(!assets.join("px_old_stroke.png").exists());
        assert!(assets.join("px_latest_stroke.png").exists());

        // Corrupt project should fail closed and protect assets
        fs::write(assets.join("orphan_during_corrupt.png"), b"keep").unwrap();
        fs::write(dir.join("Broken.solphoto"), "{ not valid json").unwrap();
        let removed_corrupt = prune_orphan_photo_assets(&dir, 0);
        assert_eq!(removed_corrupt, 0);
        assert!(assets.join("orphan_during_corrupt.png").exists());

        let _ = fs::remove_dir_all(&dir);
    }
}
