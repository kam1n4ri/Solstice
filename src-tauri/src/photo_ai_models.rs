use crate::engine_paths::clean_native_path;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Debug, Clone, Copy)]
pub struct AiModelSpec {
    pub id: &'static str,
    pub name: &'static str,
    pub subtitle: &'static str,
    pub file_name: &'static str,
    pub url: &'static str,
    pub approx_bytes: u64,
    pub kind: &'static str,
    pub license: &'static str,
    pub recommended: bool,
}

pub const AI_MODEL_CATALOG: &[AiModelSpec] = &[
    AiModelSpec {
        id: "birefnet-lite",
        name: "BiRefNet Lite",
        subtitle: "Fast, crisp cutouts for people, products & art",
        file_name: "BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx",
        url: "https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx",
        approx_bytes: 223_975_000,
        kind: "rembg",
        license: "MIT",
        recommended: true,
    },
    AiModelSpec {
        id: "birefnet-general",
        name: "BiRefNet Studio",
        subtitle: "Maximum hair & fine-edge studio precision",
        file_name: "BiRefNet-general-epoch_244.onnx",
        url: "https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-epoch_244.onnx",
        approx_bytes: 972_660_000,
        kind: "rembg",
        license: "MIT",
        recommended: false,
    },
    AiModelSpec {
        id: "isnet-anime",
        name: "ISNet Anime",
        subtitle: "Specialized for anime characters & 2D illustrations",
        file_name: "isnet-anime.onnx",
        url: "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-anime.onnx",
        approx_bytes: 176_055_000,
        kind: "rembg",
        license: "Apache-2.0",
        recommended: false,
    },
];

#[derive(Debug, Clone, Serialize)]
pub struct PhotoAiModelStatus {
    pub id: String,
    pub name: String,
    pub subtitle: String,
    pub kind: String,
    pub license: String,
    pub recommended: bool,
    #[serde(rename = "approxBytes")]
    pub approx_bytes: u64,
    pub installed: bool,
    #[serde(rename = "installedBytes")]
    pub installed_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct PhotoAiCapabilities {
    #[serde(rename = "waifu2xReady")]
    pub waifu2x_ready: bool,
    #[serde(rename = "realesrganReady")]
    pub realesrgan_ready: bool,
    #[serde(rename = "onnxReady")]
    pub onnx_ready: bool,
    pub models: Vec<PhotoAiModelStatus>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PhotoAiModelProgressEvent {
    #[serde(rename = "modelId")]
    pub model_id: String,
    #[serde(rename = "downloadedBytes")]
    pub downloaded_bytes: u64,
    #[serde(rename = "totalBytes")]
    pub total_bytes: u64,
    pub percent: f64,
    pub stage: String,
}

#[derive(Default)]
pub struct PhotoAiDownloadState {
    cancels: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl PhotoAiDownloadState {
    pub fn register(&self, model_id: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut map) = self.cancels.lock() {
            if let Some(prev) = map.insert(model_id.to_string(), Arc::clone(&flag)) {
                prev.store(true, Ordering::SeqCst);
            }
        }
        flag
    }

    pub fn cancel(&self, model_id: &str) {
        if let Ok(map) = self.cancels.lock() {
            if let Some(flag) = map.get(model_id) {
                flag.store(true, Ordering::SeqCst);
            }
        }
    }

    pub fn finish(&self, model_id: &str, flag: &Arc<AtomicBool>) {
        if let Ok(mut map) = self.cancels.lock() {
            if let Some(current) = map.get(model_id) {
                if Arc::ptr_eq(current, flag) {
                    map.remove(model_id);
                }
            }
        }
    }
}

pub fn find_model_spec(model_id: &str) -> Result<&'static AiModelSpec, String> {
    AI_MODEL_CATALOG
        .iter()
        .find(|m| m.id == model_id)
        .ok_or_else(|| format!("Unknown AI model '{}'", model_id))
}

pub fn get_ai_models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = clean_native_path(
        app.path()
            .app_data_dir()
            .map_err(|e| format!("Unable to resolve app data directory: {}", e))?,
    )
    .join("ai_models");
    fs::create_dir_all(&dir).map_err(|e| format!("Cannot create AI models folder: {}", e))?;
    Ok(dir)
}

pub fn resolve_model_path(app: &AppHandle, model_id: &str) -> Result<PathBuf, String> {
    let spec = find_model_spec(model_id)?;
    let dir = get_ai_models_dir(app)?;
    Ok(dir.join(spec.file_name))
}

pub fn list_model_statuses(app: &AppHandle) -> Vec<PhotoAiModelStatus> {
    let dir = get_ai_models_dir(app).ok();
    AI_MODEL_CATALOG
        .iter()
        .map(|spec| {
            let path = dir.as_ref().map(|d| d.join(spec.file_name));
            let installed_bytes = path
                .as_ref()
                .and_then(|p| fs::metadata(p).ok())
                .filter(|m| m.is_file() && m.len() > 1_000_000)
                .map(|m| m.len())
                .unwrap_or(0);
            PhotoAiModelStatus {
                id: spec.id.to_string(),
                name: spec.name.to_string(),
                subtitle: spec.subtitle.to_string(),
                kind: spec.kind.to_string(),
                license: spec.license.to_string(),
                recommended: spec.recommended,
                approx_bytes: spec.approx_bytes,
                installed: installed_bytes > 0,
                installed_bytes,
            }
        })
        .collect()
}

pub async fn download_ai_model(
    app: &AppHandle,
    model_id: &str,
    cancel_flag: Arc<AtomicBool>,
) -> Result<u64, String> {
    let spec = find_model_spec(model_id)?;
    let dest = resolve_model_path(app, model_id)?;
    let part = dest.with_extension("onnx.part");
    let _ = fs::remove_file(&part);

    let client = reqwest::Client::builder()
        .user_agent("Solstice-Photo/0.3")
        .build()
        .map_err(|e| format!("Failed to initialize download client: {}", e))?;

    let mut resp = client
        .get(spec.url)
        .send()
        .await
        .map_err(|e| format!("Could not reach download server: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Download server returned HTTP {}. Please try again later.",
            resp.status().as_u16()
        ));
    }

    let total_bytes = resp.content_length().unwrap_or(spec.approx_bytes);
    let mut file = fs::File::create(&part)
        .map_err(|e| format!("Cannot create temporary model file: {}", e))?;

    let mut downloaded: u64 = 0;
    let mut last_emitted: u64 = 0;

    emit_progress(app, model_id, 0, total_bytes, "downloading");

    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("Download interrupted: {}", e))?
    {
        if cancel_flag.load(Ordering::SeqCst) {
            drop(file);
            let _ = fs::remove_file(&part);
            emit_progress(app, model_id, downloaded, total_bytes, "canceled");
            return Err("Download canceled.".to_string());
        }
        file.write_all(&chunk)
            .map_err(|e| format!("Failed writing model to disk: {}", e))?;
        downloaded += chunk.len() as u64;

        // Throttle progress events (~every 512 KB) to keep UI silky smooth
        if downloaded.saturating_sub(last_emitted) >= 512 * 1024 || downloaded >= total_bytes {
            last_emitted = downloaded;
            emit_progress(app, model_id, downloaded, total_bytes, "downloading");
        }
    }

    file.flush()
        .map_err(|e| format!("Failed flushing downloaded model: {}", e))?;
    drop(file);

    if downloaded < 10_000_000 {
        let _ = fs::remove_file(&part);
        return Err("Downloaded model file appears incomplete. Please try again.".to_string());
    }

    finalize_atomic_move(&part, &dest)?;
    emit_progress(app, model_id, downloaded, downloaded, "ready");
    Ok(downloaded)
}

fn finalize_atomic_move(src: &Path, dest: &Path) -> Result<(), String> {
    if dest.exists() {
        let _ = fs::remove_file(dest);
    }
    if fs::rename(src, dest).is_err() {
        fs::copy(src, dest).map_err(|e| format!("Failed saving downloaded model: {}", e))?;
        let _ = fs::remove_file(src);
    }
    Ok(())
}

fn emit_progress(app: &AppHandle, model_id: &str, downloaded: u64, total: u64, stage: &str) {
    let pct = if total > 0 {
        ((downloaded as f64 / total as f64) * 100.0).clamp(0.0, 100.0)
    } else {
        0.0
    };
    let _ = app.emit(
        "photo-ai-model-progress",
        PhotoAiModelProgressEvent {
            model_id: model_id.to_string(),
            downloaded_bytes: downloaded,
            total_bytes: total,
            percent: (pct * 10.0).round() / 10.0,
            stage: stage.to_string(),
        },
    );
}

pub fn delete_ai_model(app: &AppHandle, model_id: &str) -> Result<(), String> {
    let dest = resolve_model_path(app, model_id)?;
    let part = dest.with_extension("onnx.part");
    let _ = fs::remove_file(&part);
    if dest.exists() {
        fs::remove_file(&dest).map_err(|e| format!("Failed to delete AI model: {}", e))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn model_catalog_lookup_works() {
        assert!(find_model_spec("birefnet-lite").is_ok());
        assert!(find_model_spec("birefnet-general").is_ok());
        assert!(find_model_spec("isnet-anime").is_ok());
        assert!(find_model_spec("../evil").is_err());
    }
}
