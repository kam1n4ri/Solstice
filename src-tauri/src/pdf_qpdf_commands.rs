use crate::pdf_engine::save_working_pdf;
use crate::qpdf_engine::{
    compress_pdf_bytes, count_pdf_pages, normalize_pdf_bytes, protect_pdf_bytes, unlock_pdf_bytes,
    CompressionPreset,
};
use serde::Serialize;
use std::fs;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::AppHandle;

#[derive(Debug, Serialize)]
pub struct QpdfProtectResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "fileSize")]
    pub file_size: Option<u64>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct QpdfCompressResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "originalSize")]
    pub original_size: Option<u64>,
    #[serde(rename = "compressedSize")]
    pub compressed_size: Option<u64>,
    #[serde(rename = "pageCount")]
    pub page_count: Option<u32>,
    #[serde(rename = "alreadyOptimal")]
    pub already_optimal: Option<bool>,
    pub error: Option<String>,
}

fn header_decoded_raw(request: &Request<'_>, name: &str) -> Option<String> {
    let raw = request.headers().get(name)?.to_str().ok()?;
    let decoded = urlencoding::decode(raw).ok()?.into_owned();
    if decoded.is_empty() {
        None
    } else {
        Some(decoded)
    }
}

fn header_decoded(request: &Request<'_>, name: &str) -> Option<String> {
    let raw = request.headers().get(name)?.to_str().ok()?;
    let decoded = urlencoding::decode(raw).ok()?.into_owned();
    let trimmed = decoded.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn header_bool(request: &Request<'_>, name: &str, default: bool) -> bool {
    match header_decoded(request, name).as_deref() {
        Some("true") | Some("1") | Some("yes") => true,
        Some("false") | Some("0") | Some("no") => false,
        _ => default,
    }
}

fn extract_source_bytes(request: &Request<'_>) -> Result<Vec<u8>, String> {
    if let InvokeBody::Raw(bytes) = request.body() {
        if !bytes.is_empty() {
            return Ok(bytes.to_vec());
        }
    }
    if let Some(path) = header_decoded(request, "x-file-path") {
        return fs::read(&path).map_err(|e| format!("Failed to read '{}': {}", path, e));
    }
    Err("No PDF file path or binary payload was provided.".to_string())
}

#[tauri::command]
pub async fn pdf_qpdf_protect(
    app: AppHandle,
    request: Request<'_>,
) -> Result<QpdfProtectResult, String> {
    let password = header_decoded_raw(&request, "x-password").unwrap_or_default();
    if password.is_empty() {
        return Ok(QpdfProtectResult {
            success: false,
            file_path: None,
            file_name: None,
            file_size: None,
            error: Some("A password is required to encrypt this PDF.".to_string()),
        });
    }
    let owner_password = header_decoded_raw(&request, "x-owner-password");
    let allow_print = header_bool(&request, "x-allow-print", true);
    let allow_copy = header_bool(&request, "x-allow-copy", true);
    let default_name =
        header_decoded(&request, "x-default-name").unwrap_or_else(|| "Protected.pdf".to_string());

    let src_bytes = match extract_source_bytes(&request) {
        Ok(b) => b,
        Err(e) => {
            return Ok(QpdfProtectResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || {
        match protect_pdf_bytes(
            Some(&app),
            &src_bytes,
            &password,
            owner_password.as_deref(),
            allow_print,
            allow_copy,
        ) {
            Ok(encrypted) => {
                let file_size = encrypted.len() as u64;
                match save_working_pdf(&app, None, Some(default_name), None, &encrypted) {
                    Ok((file_path, file_name)) => QpdfProtectResult {
                        success: true,
                        file_path: Some(file_path),
                        file_name: Some(file_name),
                        file_size: Some(file_size),
                        error: None,
                    },
                    Err(e) => QpdfProtectResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        file_size: None,
                        error: Some(e),
                    },
                }
            }
            Err(e) => QpdfProtectResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("PDF protect worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_qpdf_unlock(
    app: AppHandle,
    request: Request<'_>,
) -> Result<QpdfProtectResult, String> {
    let password = header_decoded_raw(&request, "x-password");
    let default_name =
        header_decoded(&request, "x-default-name").unwrap_or_else(|| "Unlocked.pdf".to_string());

    let src_bytes = match extract_source_bytes(&request) {
        Ok(b) => b,
        Err(e) => {
            return Ok(QpdfProtectResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || {
        match unlock_pdf_bytes(Some(&app), &src_bytes, password.as_deref()) {
            Ok(unlocked) => {
                let file_size = unlocked.len() as u64;
                match save_working_pdf(&app, None, Some(default_name), None, &unlocked) {
                    Ok((file_path, file_name)) => QpdfProtectResult {
                        success: true,
                        file_path: Some(file_path),
                        file_name: Some(file_name),
                        file_size: Some(file_size),
                        error: None,
                    },
                    Err(e) => QpdfProtectResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        file_size: None,
                        error: Some(e),
                    },
                }
            }
            Err(e) => QpdfProtectResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("PDF unlock worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_qpdf_compress(
    app: AppHandle,
    request: Request<'_>,
) -> Result<QpdfCompressResult, String> {
    let preset_raw = header_decoded(&request, "x-preset").unwrap_or_else(|| "balanced".to_string());
    let preset = CompressionPreset::from_str(&preset_raw);
    let default_name =
        header_decoded(&request, "x-default-name").unwrap_or_else(|| "Compressed.pdf".to_string());

    let src_bytes = match extract_source_bytes(&request) {
        Ok(b) => b,
        Err(e) => {
            return Ok(QpdfCompressResult {
                success: false,
                file_path: None,
                file_name: None,
                original_size: None,
                compressed_size: None,
                page_count: None,
                already_optimal: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || {
        let original_size = src_bytes.len() as u64;
        match compress_pdf_bytes(Some(&app), &src_bytes, preset) {
            Ok((compressed, already_optimal)) => {
                let compressed_size = compressed.len() as u64;
                let page_count = count_pdf_pages(Some(&app), &compressed);
                match save_working_pdf(&app, None, Some(default_name), None, &compressed) {
                    Ok((file_path, file_name)) => QpdfCompressResult {
                        success: true,
                        file_path: Some(file_path),
                        file_name: Some(file_name),
                        original_size: Some(original_size),
                        compressed_size: Some(compressed_size),
                        page_count,
                        already_optimal: Some(already_optimal),
                        error: None,
                    },
                    Err(e) => QpdfCompressResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        original_size: Some(original_size),
                        compressed_size: None,
                        page_count: None,
                        already_optimal: None,
                        error: Some(e),
                    },
                }
            }
            Err(e) => QpdfCompressResult {
                success: false,
                file_path: None,
                file_name: None,
                original_size: Some(original_size),
                compressed_size: None,
                page_count: None,
                already_optimal: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("PDF compress worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_qpdf_normalize(app: AppHandle, request: Request<'_>) -> Result<Response, String> {
    let src_bytes = extract_source_bytes(&request)?;
    tauri::async_runtime::spawn_blocking(move || {
        let out = normalize_pdf_bytes(Some(&app), &src_bytes)?;
        Ok(Response::new(out))
    })
    .await
    .map_err(|e| format!("PDF repair worker failed: {}", e))?
}
