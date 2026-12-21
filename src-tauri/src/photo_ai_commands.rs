use image::{DynamicImage, RgbaImage};
use serde::Serialize;
use std::fs;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, State};

use crate::photo_ai_models::{
    delete_ai_model, download_ai_model, list_model_statuses, PhotoAiCapabilities,
    PhotoAiDownloadState,
};
use crate::photo_ai_progress::{emit_job_progress, PhotoAiJobState};
use crate::photo_ai_rembg::{
    apply_matte_to_cutout, evict_cached_session, is_onnxruntime_ready, matte_to_mask_rgba,
    predict_alpha_matte,
};
use crate::photo_ai_upscale::{
    is_realesrgan_ready, is_waifu2x_ready, run_upscale_image, save_rgba_as_new_asset,
};
use crate::photo_engine::{get_photo_assets_dir, resolve_asset_path};
use crate::photo_types::PhotoAssetInfo;

#[derive(Debug, Serialize)]
pub struct PhotoAiAssetResult {
    pub success: bool,
    pub canceled: Option<bool>,
    pub asset: Option<PhotoAssetInfo>,
    pub error: Option<String>,
}

impl PhotoAiAssetResult {
    fn ok(asset: PhotoAssetInfo) -> Self {
        Self {
            success: true,
            canceled: None,
            asset: Some(asset),
            error: None,
        }
    }

    fn canceled() -> Self {
        Self {
            success: false,
            canceled: Some(true),
            asset: None,
            error: None,
        }
    }

    fn err(msg: impl Into<String>) -> Self {
        let s = msg.into();
        if s == "Canceled." {
            return Self::canceled();
        }
        Self {
            success: false,
            canceled: None,
            asset: None,
            error: Some(s),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct PhotoAiActionResult {
    pub success: bool,
    pub capabilities: Option<PhotoAiCapabilities>,
    pub error: Option<String>,
}

fn build_capabilities(app: &AppHandle) -> PhotoAiCapabilities {
    PhotoAiCapabilities {
        waifu2x_ready: is_waifu2x_ready(Some(app)),
        realesrgan_ready: is_realesrgan_ready(Some(app)),
        onnx_ready: is_onnxruntime_ready(Some(app)),
        models: list_model_statuses(app),
    }
}

fn header_str(request: &Request<'_>, name: &str) -> Option<String> {
    request
        .headers()
        .get(name)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn extract_rgba_from_request(request: &Request<'_>) -> Result<DynamicImage, String> {
    let width: u32 = header_str(request, "x-photo-width")
        .and_then(|s| s.parse().ok())
        .ok_or_else(|| "Missing image width header".to_string())?;
    let height: u32 = header_str(request, "x-photo-height")
        .and_then(|s| s.parse().ok())
        .ok_or_else(|| "Missing image height header".to_string())?;

    let raw = match request.body() {
        InvokeBody::Raw(bytes) => bytes.to_vec(),
        _ => return Err("Expected raw RGBA binary payload".to_string()),
    };

    let expected = (width as usize)
        .checked_mul(height as usize)
        .and_then(|p| p.checked_mul(4))
        .ok_or_else(|| "Invalid image dimensions".to_string())?;
    if raw.len() != expected {
        return Err("RGBA payload size does not match dimensions".to_string());
    }

    let img = RgbaImage::from_raw(width, height, raw)
        .ok_or_else(|| "Failed to reconstruct RGBA image".to_string())?;
    Ok(DynamicImage::ImageRgba8(img))
}

#[tauri::command]
pub async fn photo_ai_get_capabilities(app: AppHandle) -> Result<PhotoAiCapabilities, String> {
    tauri::async_runtime::spawn_blocking(move || build_capabilities(&app))
        .await
        .map_err(|e| format!("Failed checking AI capabilities: {}", e))
}

#[tauri::command]
pub async fn photo_ai_download_model(
    app: AppHandle,
    state: State<'_, PhotoAiDownloadState>,
    model_id: String,
) -> Result<PhotoAiActionResult, String> {
    let cancel_flag = state.register(&model_id);
    let dl_res = download_ai_model(&app, &model_id, cancel_flag.clone()).await;
    state.finish(&model_id, &cancel_flag);

    match dl_res {
        Ok(_) => Ok(PhotoAiActionResult {
            success: true,
            capabilities: Some(build_capabilities(&app)),
            error: None,
        }),
        Err(msg) => Ok(PhotoAiActionResult {
            success: false,
            capabilities: Some(build_capabilities(&app)),
            error: Some(msg),
        }),
    }
}

#[tauri::command]
pub async fn photo_ai_cancel_download(
    state: State<'_, PhotoAiDownloadState>,
    model_id: String,
) -> Result<(), String> {
    state.cancel(&model_id);
    Ok(())
}

#[tauri::command]
pub async fn photo_ai_cancel_job(state: State<'_, PhotoAiJobState>) -> Result<(), String> {
    state.cancel();
    Ok(())
}

/// Immediately removes a discarded AI preview asset from `.assets/` (only allows AI-prefixed preview assets).
#[tauri::command]
pub async fn photo_ai_discard_asset(app: AppHandle, asset_id: String) -> Result<(), String> {
    if !(asset_id.starts_with("asset_up_")
        || asset_id.starts_with("asset_cut_")
        || asset_id.starts_with("asset_mask_"))
    {
        return Ok(());
    }
    let assets_dir = get_photo_assets_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        if let Ok(path) = resolve_asset_path(&assets_dir, &asset_id) {
            let _ = fs::remove_file(path);
        }
    })
    .await
    .map_err(|e| format!("Failed discarding preview asset: {}", e))
}

#[tauri::command]
pub async fn photo_ai_delete_model(
    app: AppHandle,
    state: State<'_, PhotoAiDownloadState>,
    model_id: String,
) -> Result<PhotoAiActionResult, String> {
    state.cancel(&model_id);
    tauri::async_runtime::spawn_blocking(move || {
        evict_cached_session(&model_id);
        match delete_ai_model(&app, &model_id) {
            Ok(()) => PhotoAiActionResult {
                success: true,
                capabilities: Some(build_capabilities(&app)),
                error: None,
            },
            Err(msg) => PhotoAiActionResult {
                success: false,
                capabilities: Some(build_capabilities(&app)),
                error: Some(msg),
            },
        }
    })
    .await
    .map_err(|e| format!("Failed deleting AI model: {}", e))
}

#[tauri::command]
pub async fn photo_ai_upscale_asset(
    app: AppHandle,
    job_state: State<'_, PhotoAiJobState>,
    asset_id: String,
    engine: String,
    scale: u32,
    denoise: Option<i32>,
) -> Result<PhotoAiAssetResult, String> {
    let assets_dir = get_photo_assets_dir(&app);
    let noise = denoise.unwrap_or(1);
    let cancel_flag = job_state.begin();
    let flag_worker = cancel_flag.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let src_path = match resolve_asset_path(&assets_dir, &asset_id) {
            Ok(p) => p,
            Err(e) => return PhotoAiAssetResult::err(e),
        };
        let decoded = match image::open(&src_path) {
            Ok(img) => img,
            Err(e) => return PhotoAiAssetResult::err(format!("Failed to read layer image: {}", e)),
        };
        match run_upscale_image(Some(&app), &decoded, &engine, scale, noise, &flag_worker) {
            Ok(rgba) => {
                emit_job_progress(Some(&app), "upscale", "saving", 97.0, "Saving preview...", None);
                match save_rgba_as_new_asset(&assets_dir, &rgba, "up", "upscaled") {
                    Ok(info) => {
                        emit_job_progress(Some(&app), "upscale", "done", 100.0, "Ready to compare", None);
                        PhotoAiAssetResult::ok(info)
                    }
                    Err(e) => PhotoAiAssetResult::err(e),
                }
            }
            Err(e) => PhotoAiAssetResult::err(e),
        }
    })
    .await
    .map_err(|e| format!("Upscale worker crashed: {}", e));

    job_state.finish(&cancel_flag);
    result
}

#[tauri::command]
pub async fn photo_ai_upscale_rgba_raw(
    app: AppHandle,
    job_state: State<'_, PhotoAiJobState>,
    request: Request<'_>,
) -> Result<PhotoAiAssetResult, String> {
    let engine = header_str(&request, "x-ai-engine").unwrap_or_else(|| "realesrgan".to_string());
    let scale: u32 = header_str(&request, "x-ai-scale")
        .and_then(|s| s.parse().ok())
        .unwrap_or(2);
    let denoise: i32 = header_str(&request, "x-ai-denoise")
        .and_then(|s| s.parse().ok())
        .unwrap_or(1);
    let source = match extract_rgba_from_request(&request) {
        Ok(img) => img,
        Err(e) => return Ok(PhotoAiAssetResult::err(e)),
    };

    let assets_dir = get_photo_assets_dir(&app);
    let cancel_flag = job_state.begin();
    let flag_worker = cancel_flag.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        match run_upscale_image(Some(&app), &source, &engine, scale, denoise, &flag_worker) {
            Ok(rgba) => {
                emit_job_progress(Some(&app), "upscale", "saving", 97.0, "Saving preview...", None);
                match save_rgba_as_new_asset(&assets_dir, &rgba, "up", "upscaled") {
                    Ok(info) => {
                        emit_job_progress(Some(&app), "upscale", "done", 100.0, "Ready to compare", None);
                        PhotoAiAssetResult::ok(info)
                    }
                    Err(e) => PhotoAiAssetResult::err(e),
                }
            }
            Err(e) => PhotoAiAssetResult::err(e),
        }
    })
    .await
    .map_err(|e| format!("Canvas upscale worker crashed: {}", e));

    job_state.finish(&cancel_flag);
    result
}

#[tauri::command]
pub async fn photo_ai_remove_bg_asset(
    app: AppHandle,
    job_state: State<'_, PhotoAiJobState>,
    asset_id: String,
    model_id: String,
    output_mode: String,
) -> Result<PhotoAiAssetResult, String> {
    let assets_dir = get_photo_assets_dir(&app);
    let cancel_flag = job_state.begin();
    let flag_worker = cancel_flag.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let src_path = match resolve_asset_path(&assets_dir, &asset_id) {
            Ok(p) => p,
            Err(e) => return PhotoAiAssetResult::err(e),
        };
        let decoded = match image::open(&src_path) {
            Ok(img) => img,
            Err(e) => return PhotoAiAssetResult::err(format!("Failed to read layer image: {}", e)),
        };
        let matte = match predict_alpha_matte(&app, &decoded, &model_id, &flag_worker) {
            Ok(m) => m,
            Err(e) => return PhotoAiAssetResult::err(e),
        };
        let out_rgba = if output_mode == "layer-mask" {
            matte_to_mask_rgba(&matte)
        } else {
            apply_matte_to_cutout(&decoded, &matte)
        };
        let prefix = if output_mode == "layer-mask" { "mask" } else { "cut" };
        match save_rgba_as_new_asset(&assets_dir, &out_rgba, prefix, "cutout") {
            Ok(info) => {
                emit_job_progress(Some(&app), "rembg", "done", 100.0, "Ready to compare", None);
                PhotoAiAssetResult::ok(info)
            }
            Err(e) => PhotoAiAssetResult::err(e),
        }
    })
    .await
    .map_err(|e| format!("Background removal worker crashed: {}", e));

    job_state.finish(&cancel_flag);
    result
}

#[tauri::command]
pub async fn photo_ai_remove_bg_rgba_raw(
    app: AppHandle,
    job_state: State<'_, PhotoAiJobState>,
    request: Request<'_>,
) -> Result<PhotoAiAssetResult, String> {
    let model_id =
        header_str(&request, "x-ai-model").unwrap_or_else(|| "birefnet-lite".to_string());
    let output_mode =
        header_str(&request, "x-ai-output").unwrap_or_else(|| "cutout-layer".to_string());
    let source = match extract_rgba_from_request(&request) {
        Ok(img) => img,
        Err(e) => return Ok(PhotoAiAssetResult::err(e)),
    };

    let assets_dir = get_photo_assets_dir(&app);
    let cancel_flag = job_state.begin();
    let flag_worker = cancel_flag.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let matte = match predict_alpha_matte(&app, &source, &model_id, &flag_worker) {
            Ok(m) => m,
            Err(e) => return PhotoAiAssetResult::err(e),
        };
        let out_rgba = if output_mode == "layer-mask" {
            matte_to_mask_rgba(&matte)
        } else {
            apply_matte_to_cutout(&source, &matte)
        };
        let prefix = if output_mode == "layer-mask" { "mask" } else { "cut" };
        match save_rgba_as_new_asset(&assets_dir, &out_rgba, prefix, "cutout") {
            Ok(info) => {
                emit_job_progress(Some(&app), "rembg", "done", 100.0, "Ready to compare", None);
                PhotoAiAssetResult::ok(info)
            }
            Err(e) => PhotoAiAssetResult::err(e),
        }
    })
    .await
    .map_err(|e| format!("Background removal worker crashed: {}", e));

    job_state.finish(&cancel_flag);
    result
}
