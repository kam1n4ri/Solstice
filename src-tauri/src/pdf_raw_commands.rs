use crate::pdf_commands::PdfSaveResult;
use crate::pdf_engine::{ensure_working_copy, normalize_path, save_working_pdf};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::AppHandle;

#[derive(Debug, Serialize)]
pub struct PdfWorkingCopyMeta {
    pub success: bool,
    pub canceled: Option<bool>,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "fileSize")]
    pub file_size: Option<u64>,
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

fn sanitize_name(raw: &str) -> Result<String, String> {
    let base = Path::new(raw)
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| format!("Invalid file name: {}", raw))?;
    let cleaned: String = base
        .chars()
        .map(|c| match c {
            '/' | '\\' | '?' | '%' | '*' | ':' | '|' | '"' | '<' | '>' | '\0' => '-',
            other => other,
        })
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        return Err(format!("Unsafe file name: {}", raw));
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
pub async fn pdf_read_file_raw(file_path: String) -> Result<Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&file_path)
            .map_err(|e| format!("Failed to read '{}': {}", file_path, e))?;
        Ok(Response::new(bytes))
    })
    .await
    .map_err(|e| format!("PDF read worker failed: {}", e))?
}

#[tauri::command]
pub async fn pdf_prepare_working_copy(
    app: AppHandle,
    file_path: Option<String>,
) -> Result<PdfWorkingCopyMeta, String> {
    let source_path = match file_path {
        Some(p) if !p.is_empty() => p,
        _ => {
            let picked = rfd::AsyncFileDialog::new()
                .add_filter("PDF Documents", &["pdf"])
                .set_title("Open PDF Document")
                .pick_file()
                .await;
            match picked {
                Some(f) => f.path().to_string_lossy().to_string(),
                None => {
                    return Ok(PdfWorkingCopyMeta {
                        success: false,
                        canceled: Some(true),
                        file_path: None,
                        file_name: None,
                        file_size: None,
                        error: None,
                    });
                }
            }
        }
    };

    tauri::async_runtime::spawn_blocking(move || match ensure_working_copy(&app, &source_path) {
        Ok(working_path) => {
            let file_size = fs::metadata(&working_path).map(|m| m.len()).unwrap_or(0);
            let file_name = working_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("Document.pdf")
                .to_string();
            PdfWorkingCopyMeta {
                success: true,
                canceled: None,
                file_path: Some(normalize_path(&working_path)),
                file_name: Some(file_name),
                file_size: Some(file_size),
                error: None,
            }
        }
        Err(e) => PdfWorkingCopyMeta {
            success: false,
            canceled: None,
            file_path: None,
            file_name: None,
            file_size: None,
            error: Some(e),
        },
    })
    .await
    .map_err(|e| format!("Working copy worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_save_file_raw(
    app: AppHandle,
    request: Request<'_>,
) -> Result<PdfSaveResult, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Ok(PdfSaveResult {
            success: false,
            canceled: None,
            file_path: None,
            file_name: None,
            error: Some("Expected raw binary PDF payload.".to_string()),
        });
    };

    let data = bytes.to_vec();
    let file_path = header_decoded(&request, "x-file-path");
    let file_name = header_decoded(&request, "x-file-name");
    let title = header_decoded(&request, "x-title");

    tauri::async_runtime::spawn_blocking(move || {
        match save_working_pdf(&app, file_path, file_name, title, &data) {
            Ok((saved_path, final_name)) => PdfSaveResult {
                success: true,
                canceled: None,
                file_path: Some(saved_path),
                file_name: Some(final_name),
                error: None,
            },
            Err(e) => PdfSaveResult {
                success: false,
                canceled: None,
                file_path: None,
                file_name: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("PDF save worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_export_file_raw(request: Request<'_>) -> Result<PdfSaveResult, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Ok(PdfSaveResult {
            success: false,
            canceled: None,
            file_path: None,
            file_name: None,
            error: Some("Expected raw binary PDF payload.".to_string()),
        });
    };

    let data = bytes.to_vec();
    let def_name =
        header_decoded(&request, "x-default-name").unwrap_or_else(|| "Exported_Document.pdf".to_string());

    let handle = rfd::AsyncFileDialog::new()
        .add_filter("PDF Documents", &["pdf"])
        .set_file_name(&def_name)
        .set_title("Export PDF Document")
        .save_file()
        .await;

    let Some(file) = handle else {
        return Ok(PdfSaveResult {
            success: false,
            canceled: Some(true),
            file_path: None,
            file_name: None,
            error: None,
        });
    };

    let path = file.path().to_path_buf();
    tauri::async_runtime::spawn_blocking(move || match fs::write(&path, &data) {
        Ok(_) => {
            let file_name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(&def_name)
                .to_string();
            PdfSaveResult {
                success: true,
                canceled: None,
                file_path: Some(normalize_path(&path)),
                file_name: Some(file_name),
                error: None,
            }
        }
        Err(e) => PdfSaveResult {
            success: false,
            canceled: None,
            file_path: None,
            file_name: None,
            error: Some(format!("Failed to write exported PDF: {}", e)),
        },
    })
    .await
    .map_err(|e| format!("PDF export worker failed: {}", e))
}

#[tauri::command]
pub async fn pdf_pick_export_folder() -> Result<Option<String>, String> {
    let folder = rfd::AsyncFileDialog::new()
        .set_title("Select Destination Folder")
        .pick_folder()
        .await;
    Ok(folder.map(|f| normalize_path(f.path())))
}

#[tauri::command]
pub async fn pdf_write_binary_to_folder(request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected binary file payload.".to_string());
    };
    let folder_path = header_decoded(&request, "x-folder-path")
        .ok_or_else(|| "Missing destination folder header.".to_string())?;
    let raw_name = header_decoded(&request, "x-file-name")
        .ok_or_else(|| "Missing file name header.".to_string())?;
    let safe_name = sanitize_name(&raw_name)?;
    let data = bytes.to_vec();

    tauri::async_runtime::spawn_blocking(move || {
        let dest = PathBuf::from(&folder_path).join(&safe_name);
        fs::write(&dest, &data)
            .map_err(|e| format!("Failed to write '{}': {}", safe_name, e))?;
        Ok(normalize_path(&dest))
    })
    .await
    .map_err(|e| format!("Folder write worker failed: {}", e))?
}
