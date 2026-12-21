use crate::ffmpeg_engine::{
    extract_preview_frame_jpeg, extract_single_hd_frame, probe_video_info,
    stream_lowres_scan_frames, VideoMetaInfo,
};
use crate::lecture_vision::{
    analyze_scan_frames, detect_candidate_frame_indices, encode_preview_data_url, format_timestamp,
    DetectedLectureSlide,
};
use crate::pdf_build_engine::load_image_for_pdf;
use crate::pdf_engine::save_working_pdf;
use crate::pdf_writer::serialize_images_pdf;
use crate::recipes_steps::{execute_recipe_step, RecipeValue, StepRunCtx};
use crate::toolbox_history::record_history_item;
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

#[derive(Default)]
pub struct ToolboxCancelState {
    pub active_cancel: Mutex<Option<Arc<AtomicBool>>>,
}

#[derive(Debug, Deserialize)]
pub struct ExtractLecturePayload {
    #[serde(rename = "videoPath")]
    pub video_path: String,
    #[serde(rename = "intervalSec", default = "default_interval")]
    pub interval_sec: f64,
    #[serde(default = "default_sensitivity")]
    pub sensitivity: String,
    #[serde(rename = "startSec", default)]
    pub start_sec: Option<f64>,
    #[serde(rename = "endSec", default)]
    pub end_sec: Option<f64>,
}

fn default_interval() -> f64 {
    2.0
}
fn default_sensitivity() -> String {
    "balanced".to_string()
}

#[derive(Debug, Clone, Serialize)]
pub struct LectureProgressEvent {
    pub stage: String,
    pub detail: String,
    pub percent: u8,
}

#[derive(Debug, Serialize)]
pub struct ExtractLectureResult {
    pub success: bool,
    #[serde(rename = "sessionDir")]
    pub session_dir: Option<String>,
    pub slides: Vec<DetectedLectureSlide>,
    #[serde(rename = "sampledFrames")]
    pub sampled_frames: usize,
    pub error: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct NudgeSlideResult {
    pub path: String,
    #[serde(rename = "sessionDir")]
    pub session_dir: String,
    #[serde(rename = "timestampSec")]
    pub timestamp_sec: f64,
    #[serde(rename = "timestampLabel")]
    pub timestamp_label: String,
    #[serde(rename = "previewDataUrl")]
    pub preview_data_url: String,
}

#[derive(Debug, Deserialize)]
pub struct BuildLecturePdfPayload {
    #[serde(rename = "imagePaths")]
    pub image_paths: Vec<String>,
    #[serde(rename = "outputName")]
    pub output_name: String,
    #[serde(rename = "fitMode", default = "default_fit")]
    pub fit_mode: String,
    #[serde(rename = "makeSearchable", default)]
    pub make_searchable: bool,
}

fn default_fit() -> String {
    "original".to_string()
}

#[derive(Debug, Serialize)]
pub struct BuildLecturePdfResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "pageCount")]
    pub page_count: usize,
    #[serde(rename = "fileSize")]
    pub file_size: usize,
    pub error: Option<String>,
}

fn emit_lec(app: &AppHandle, stage: &str, detail: &str, percent: u8) {
    let _ = app.emit(
        "lecture-capture-progress",
        LectureProgressEvent {
            stage: stage.to_string(),
            detail: detail.to_string(),
            percent,
        },
    );
}

fn cleanup_stale_lecture_sessions() {
    let cutoff = std::time::Duration::from_secs(24 * 3600);
    let now = SystemTime::now();
    if let Ok(entries) = fs::read_dir(std::env::temp_dir()) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            if !name.to_string_lossy().starts_with("solstice-lecture-") {
                continue;
            }
            let is_old = entry
                .metadata()
                .ok()
                .and_then(|m| m.modified().ok())
                .and_then(|t| now.duration_since(t).ok())
                .map(|age| age > cutoff)
                .unwrap_or(false);
            if is_old {
                let _ = fs::remove_dir_all(entry.path());
            }
        }
    }
}

fn create_lecture_session_dir() -> Result<PathBuf, String> {
    cleanup_stale_lecture_sessions();
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let dir = std::env::temp_dir().join(format!("solstice-lecture-{}", ts));
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating session folder: {}", e))?;
    Ok(dir)
}

fn resolve_valid_session_dir(session_dir: Option<&str>) -> Result<PathBuf, String> {
    match session_dir.map(str::trim).filter(|s| !s.is_empty()) {
        Some(existing) => {
            let canon = PathBuf::from(existing)
                .canonicalize()
                .map_err(|e| e.to_string())?;
            let temp_canon = std::env::temp_dir()
                .canonicalize()
                .unwrap_or_else(|_| std::env::temp_dir());
            if !canon.starts_with(&temp_canon)
                || !canon.to_string_lossy().contains("solstice-lecture-")
            {
                return Err("Invalid lecture session folder.".to_string());
            }
            Ok(canon)
        }
        None => create_lecture_session_dir(),
    }
}

#[tauri::command]
pub fn toolbox_cancel_lecture_scan(state: tauri::State<'_, ToolboxCancelState>) -> Result<(), String> {
    if let Ok(guard) = state.active_cancel.lock() {
        if let Some(flag) = guard.as_ref() {
            flag.store(true, Ordering::SeqCst);
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn toolbox_pick_video() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Choose Lecture Video")
            .add_filter("Video Files", &["mp4", "mkv", "mov", "webm", "avi", "m4v"])
            .pick_file()
            .map(|p| p.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Video picker failed: {}", e))
}

#[tauri::command]
pub async fn toolbox_probe_video(app: AppHandle, video_path: String) -> Result<VideoMetaInfo, String> {
    tauri::async_runtime::spawn_blocking(move || probe_video_info(Some(&app), Path::new(&video_path)))
        .await
        .map_err(|e| format!("Video probe failed: {}", e))?
}

#[tauri::command]
pub async fn toolbox_extract_lecture_slides(
    app: AppHandle,
    payload: ExtractLecturePayload,
    cancel_state: tauri::State<'_, ToolboxCancelState>,
) -> Result<ExtractLectureResult, String> {
    let cancel = Arc::new(AtomicBool::new(false));
    {
        let mut guard = cancel_state
            .active_cancel
            .lock()
            .map_err(|_| "Cancel lock poisoned")?;
        if let Some(prev) = guard.take() {
            prev.store(true, Ordering::SeqCst);
        }
        *guard = Some(cancel.clone());
    }

    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let video_path = PathBuf::from(&payload.video_path);
        let meta = probe_video_info(Some(&app_clone), &video_path).ok();
        let est_duration = payload
            .end_sec
            .unwrap_or_else(|| meta.as_ref().map(|m| m.duration_sec).unwrap_or(0.0))
            - payload.start_sec.unwrap_or(0.0);
        let est_frames = ((est_duration.max(10.0)) / payload.interval_sec.max(1.0)).ceil() as usize;

        // Pass 1: Fast 160x90 raw RGB pipe scan straight into RAM (zero disk writes)
        emit_lec(&app_clone, "scan", "Scanning video for potential pages...", 8);
        let raw_frames = match stream_lowres_scan_frames(
            Some(&app_clone),
            &video_path,
            payload.interval_sec,
            payload.start_sec,
            payload.end_sec,
            &cancel,
            |count| {
                let pct = 8 + ((count * 50) / est_frames.max(1)).min(50) as u8;
                emit_lec(
                    &app_clone,
                    "scan",
                    &format!("Scanning video ({} frames checked)...", count),
                    pct,
                );
            },
        ) {
            Ok(f) => f,
            Err(e) => {
                return ExtractLectureResult {
                    success: false,
                    session_dir: None,
                    slides: vec![],
                    sampled_frames: 0,
                    error: Some(e),
                };
            }
        };

        let sampled_count = raw_frames.len();
        emit_lec(&app_clone, "analyze", "Finding all potential board pages...", 62);

        let analyzed = analyze_scan_frames(&raw_frames);
        let picked_indices = detect_candidate_frame_indices(&analyzed, &payload.sensitivity);

        let session_dir = match create_lecture_session_dir() {
            Ok(d) => d,
            Err(e) => {
                return ExtractLectureResult {
                    success: false,
                    session_dir: None,
                    slides: vec![],
                    sampled_frames: sampled_count,
                    error: Some(e),
                };
            }
        };

        // Pass 2: Extract ONE real, crisp full-HD frame per candidate moment (zero compositing!)
        let total = picked_indices.len();
        let mut slides = Vec::with_capacity(total);

        for (i, &frame_idx) in picked_indices.iter().enumerate() {
            if cancel.load(Ordering::SeqCst) {
                let _ = fs::remove_dir_all(&session_dir);
                return ExtractLectureResult {
                    success: false,
                    session_dir: None,
                    slides: vec![],
                    sampled_frames: sampled_count,
                    error: Some("Scan canceled.".to_string()),
                };
            }

            let pct = 64 + (((i + 1) * 34) / total.max(1)) as u8;
            emit_lec(
                &app_clone,
                "capture",
                &format!("Capturing page {} of {}...", i + 1, total),
                pct.min(98),
            );

            let ts = analyzed[frame_idx].timestamp;
            let out_path = session_dir.join(format!("page_{:03}.jpg", i + 1));
            if extract_single_hd_frame(Some(&app_clone), &video_path, ts, 1600, &out_path).is_ok() {
                if let Ok(dyn_img) = image::open(&out_path) {
                    let preview = encode_preview_data_url(&dyn_img, 420).unwrap_or_default();
                    slides.push(DetectedLectureSlide {
                        id: format!("slide_{}_{}", i + 1, ts.round() as u64),
                        timestamp_sec: ts,
                        timestamp_label: format_timestamp(ts),
                        image_path: out_path.to_string_lossy().to_string(),
                        preview_data_url: preview,
                    });
                }
            }
        }

        emit_lec(&app_clone, "done", "Pages ready to pick", 100);
        ExtractLectureResult {
            success: !slides.is_empty(),
            session_dir: Some(session_dir.to_string_lossy().to_string()),
            slides,
            sampled_frames: sampled_count,
            error: None,
        }
    })
    .await
    .map_err(|e| format!("Lecture extraction failed: {}", e))
}

#[tauri::command]
pub async fn toolbox_preview_video_frame(
    app: AppHandle,
    video_path: String,
    timestamp_sec: f64,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let jpeg = extract_preview_frame_jpeg(Some(&app), Path::new(&video_path), timestamp_sec, 1080)?;
        Ok(format!("data:image/jpeg;base64,{}", BASE64.encode(jpeg)))
    })
    .await
    .map_err(|e| format!("Preview frame failed: {}", e))?
}

#[tauri::command]
pub async fn toolbox_nudge_slide_frame(
    app: AppHandle,
    video_path: String,
    session_dir: Option<String>,
    timestamp_sec: f64,
) -> Result<NudgeSlideResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let canon_dir = resolve_valid_session_dir(session_dir.as_deref())?;
        let safe_ts = timestamp_sec.max(0.0);
        let ts_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let out_path = canon_dir.join(format!("snap_{}_{}.jpg", safe_ts.round() as u64, ts_ms % 100000));
        extract_single_hd_frame(Some(&app), Path::new(&video_path), safe_ts, 1600, &out_path)?;
        let img = image::open(&out_path).map_err(|e| e.to_string())?;
        let preview = encode_preview_data_url(&img, 420)?;
        Ok(NudgeSlideResult {
            path: out_path.to_string_lossy().to_string(),
            session_dir: canon_dir.to_string_lossy().to_string(),
            timestamp_sec: safe_ts,
            timestamp_label: format_timestamp(safe_ts),
            preview_data_url: preview,
        })
    })
    .await
    .map_err(|e| format!("Failed capturing frame: {}", e))?
}

#[tauri::command]
pub async fn toolbox_read_slide_full(image_path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let canon = PathBuf::from(&image_path)
            .canonicalize()
            .map_err(|e| e.to_string())?;
        let temp_canon = std::env::temp_dir()
            .canonicalize()
            .unwrap_or_else(|_| std::env::temp_dir());
        if !canon.starts_with(&temp_canon)
            || !canon.to_string_lossy().contains("solstice-lecture-")
        {
            return Err("Refusing to read image outside lecture session folder.".to_string());
        }
        let bytes = fs::read(&canon).map_err(|e| e.to_string())?;
        Ok(format!("data:image/jpeg;base64,{}", BASE64.encode(bytes)))
    })
    .await
    .map_err(|e| format!("Read slide failed: {}", e))?
}

#[tauri::command]
pub async fn toolbox_build_lecture_pdf(
    app: AppHandle,
    payload: BuildLecturePdfPayload,
) -> Result<BuildLecturePdfResult, String> {
    if payload.image_paths.is_empty() {
        return Ok(BuildLecturePdfResult {
            success: false,
            file_path: None,
            file_name: None,
            page_count: 0,
            file_size: 0,
            error: Some("Pick at least one page to build the PDF.".to_string()),
        });
    }

    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut prepared = Vec::with_capacity(payload.image_paths.len());
        for p in &payload.image_paths {
            match load_image_for_pdf(Path::new(p)) {
                Ok(img) => prepared.push(img),
                Err(e) => {
                    return BuildLecturePdfResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        page_count: 0,
                        file_size: 0,
                        error: Some(e),
                    };
                }
            }
        }
        let page_count = prepared.len();
        let mut pdf_bytes = serialize_images_pdf(&prepared, &payload.fit_mode, "auto", 0.0);

        if payload.make_searchable {
            let work = std::env::temp_dir().join(format!("solstice-lec-ocr-{}", std::process::id()));
            let _ = fs::create_dir_all(&work);
            let cancel_flag = Arc::new(AtomicBool::new(false));
            let ctx = StepRunCtx {
                app: Some(&app_clone),
                cancel_flag: &cancel_flag,
                on_progress: Arc::new(|_, _| {}),
            };
            if let Ok(RecipeValue::Pdf { bytes, .. }) = execute_recipe_step(
                &ctx,
                "pdf_ocr",
                &serde_json::json!({ "lang": "eng", "skipTextPages": false }),
                RecipeValue::Pdf {
                    bytes: pdf_bytes.clone(),
                    stem: payload.output_name.clone(),
                },
                &work,
            ) {
                pdf_bytes = bytes;
            }
            let _ = fs::remove_dir_all(&work);
        }

        let clean_name = if payload.output_name.trim().to_lowercase().ends_with(".pdf") {
            payload.output_name.trim().to_string()
        } else {
            format!("{}.pdf", payload.output_name.trim())
        };
        let file_size = pdf_bytes.len();
        match save_working_pdf(&app_clone, None, Some(clean_name), None, &pdf_bytes) {
            Ok((saved_path, saved_name)) => {
                let fmt = format!(
                    "PDF · {} {}",
                    page_count,
                    if page_count == 1 { "page" } else { "pages" }
                );
                let _ = record_history_item(
                    &app_clone,
                    "lecture-capture",
                    saved_name.trim_end_matches(".pdf"),
                    Path::new(&saved_path),
                    &fmt,
                    None,
                    None,
                );
                BuildLecturePdfResult {
                    success: true,
                    file_path: Some(saved_path),
                    file_name: Some(saved_name),
                    page_count,
                    file_size,
                    error: None,
                }
            }
            Err(e) => BuildLecturePdfResult {
                success: false,
                file_path: None,
                file_name: None,
                page_count: 0,
                file_size: 0,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Build lecture PDF failed: {}", e))
}
