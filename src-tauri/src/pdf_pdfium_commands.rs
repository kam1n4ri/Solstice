use crate::pdf_annotation_store::update_clean_base_if_exists;
use crate::pdf_engine::save_working_pdf;
use crate::pdfium_forms::{
    apply_form_updates, flatten_pdf_bytes, inspect_form_fields, PdfFormFieldInfo,
    PdfFormFieldUpdate,
};
use crate::pdfium_redact::{apply_permanent_redactions, PdfRedactBox};
use crate::pdfium_text_apply::apply_text_edits;
use crate::pdfium_text_edit::{
    inspect_page_text_blocks, PdfEditableTextBlock, PdfTextEditOperation,
};
use serde::Serialize;
use std::fs;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::AppHandle;

#[derive(Debug, Serialize)]
pub struct PdfFormSaveResult {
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
pub struct PdfRedactResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "fileSize")]
    pub file_size: Option<u64>,
    #[serde(rename = "redactedPageCount")]
    pub redacted_page_count: Option<usize>,
    pub error: Option<String>,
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
pub async fn pdf_inspect_forms(
    app: AppHandle,
    request: Request<'_>,
) -> Result<Vec<PdfFormFieldInfo>, String> {
    let src_bytes = extract_source_bytes(&request)?;
    tauri::async_runtime::spawn_blocking(move || inspect_form_fields(Some(&app), &src_bytes))
        .await
        .map_err(|e| format!("Form inspect worker failed: {}", e))?
}

fn unpack_json_and_pdf<T: serde::de::DeserializeOwned>(
    request: &Request<'_>,
) -> Result<(T, Vec<u8>), String> {
    let raw = match request.body() {
        InvokeBody::Raw(bytes) if bytes.len() >= 4 => bytes.as_slice(),
        _ => return Err("Missing packed binary payload.".to_string()),
    };
    let json_len = u32::from_be_bytes([raw[0], raw[1], raw[2], raw[3]]) as usize;
    if raw.len() < 4 + json_len {
        return Err("Corrupted packed frame length.".to_string());
    }
    let parsed: T = serde_json::from_slice(&raw[4..4 + json_len])
        .map_err(|e| format!("Invalid JSON frame payload: {}", e))?;
    let trailing = &raw[4 + json_len..];
    if !trailing.is_empty() {
        return Ok((parsed, trailing.to_vec()));
    }
    if let Some(path) = header_decoded(request, "x-file-path") {
        let bytes = fs::read(&path).map_err(|e| format!("Failed to read '{}': {}", path, e))?;
        return Ok((parsed, bytes));
    }
    Err("No PDF file path or binary payload was provided.".to_string())
}

#[tauri::command]
pub async fn pdf_apply_forms(
    app: AppHandle,
    request: Request<'_>,
) -> Result<PdfFormSaveResult, String> {
    let file_path = header_decoded(&request, "x-file-path");
    let default_name = header_decoded(&request, "x-default-name");
    let flatten = header_decoded(&request, "x-flatten").as_deref() == Some("true");

    let (updates, src_bytes) = match unpack_json_and_pdf::<Vec<PdfFormFieldUpdate>>(&request) {
        Ok(pair) => pair,
        Err(e) => {
            return Ok(PdfFormSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || {
        match apply_form_updates(Some(&app), &src_bytes, &updates, flatten) {
            Ok(out_bytes) => {
                let size = out_bytes.len() as u64;
                let target_path = if flatten { None } else { file_path };
                match save_working_pdf(&app, target_path, default_name, None, &out_bytes) {
                    Ok((saved_path, saved_name)) => {
                        if !flatten {
                            update_clean_base_if_exists(&app, &saved_path, &out_bytes);
                        }
                        PdfFormSaveResult {
                            success: true,
                            file_path: Some(saved_path),
                            file_name: Some(saved_name),
                            file_size: Some(size),
                            error: None,
                        }
                    }
                    Err(e) => PdfFormSaveResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        file_size: None,
                        error: Some(e),
                    },
                }
            }
            Err(e) => PdfFormSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Form apply worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_flatten_document(
    app: AppHandle,
    request: Request<'_>,
) -> Result<Response, String> {
    let src_bytes = extract_source_bytes(&request)?;
    tauri::async_runtime::spawn_blocking(move || {
        let out = flatten_pdf_bytes(Some(&app), &src_bytes)?;
        Ok(Response::new(out))
    })
    .await
    .map_err(|e| format!("PDF flatten worker failed: {}", e))?
}

#[tauri::command]
pub async fn pdf_apply_redactions(
    app: AppHandle,
    request: Request<'_>,
) -> Result<PdfRedactResult, String> {
    let default_name =
        header_decoded(&request, "x-default-name").unwrap_or_else(|| "Redacted.pdf".to_string());

    let (boxes, src_bytes) = match unpack_json_and_pdf::<Vec<PdfRedactBox>>(&request) {
        Ok(pair) => pair,
        Err(e) => {
            return Ok(PdfRedactResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                redacted_page_count: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || {
        match apply_permanent_redactions(Some(&app), &src_bytes, &boxes) {
            Ok((out_bytes, redacted_page_count)) => {
                let size = out_bytes.len() as u64;
                match save_working_pdf(&app, None, Some(default_name), None, &out_bytes) {
                    Ok((saved_path, saved_name)) => PdfRedactResult {
                        success: true,
                        file_path: Some(saved_path),
                        file_name: Some(saved_name),
                        file_size: Some(size),
                        redacted_page_count: Some(redacted_page_count),
                        error: None,
                    },
                    Err(e) => PdfRedactResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        file_size: None,
                        redacted_page_count: None,
                        error: Some(e),
                    },
                }
            }
            Err(e) => PdfRedactResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                redacted_page_count: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("PDF redaction worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_inspect_page_text(
    app: AppHandle,
    request: Request<'_>,
) -> Result<Vec<PdfEditableTextBlock>, String> {
    let page_number = header_decoded(&request, "x-page-number")
        .and_then(|s| s.parse::<usize>().ok())
        .unwrap_or(1);
    let src_bytes = extract_source_bytes(&request)?;
    tauri::async_runtime::spawn_blocking(move || {
        inspect_page_text_blocks(Some(&app), &src_bytes, page_number)
    })
    .await
    .map_err(|e| format!("Text inspect worker failed: {}", e))?
}

#[tauri::command]
pub async fn pdf_apply_text_edits(
    app: AppHandle,
    request: Request<'_>,
) -> Result<Response, String> {
    let raw = match request.body() {
        InvokeBody::Raw(bytes) if bytes.len() > 4 => bytes.as_slice(),
        _ => return Err("Missing packed text edit payload.".to_string()),
    };
    let json_len = u32::from_be_bytes([raw[0], raw[1], raw[2], raw[3]]) as usize;
    if raw.len() < 4 + json_len {
        return Err("Corrupted text edit frame length.".to_string());
    }
    let edits: Vec<PdfTextEditOperation> = serde_json::from_slice(&raw[4..4 + json_len])
        .map_err(|e| format!("Invalid text edits JSON payload: {}", e))?;
    let pdf_bytes = raw[4 + json_len..].to_vec();

    tauri::async_runtime::spawn_blocking(move || {
        let out = apply_text_edits(Some(&app), &pdf_bytes, &edits)?;
        Ok(Response::new(out))
    })
    .await
    .map_err(|e| format!("Text edit worker failed: {}", e))?
}
