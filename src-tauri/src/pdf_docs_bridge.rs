use crate::docs_engine::{get_solstice_docs_dir, get_unique_doc_path, sanitize_doc_title};
use crate::pdf_annotation_store::atomic_write_file;
use crate::pdfium_to_docs::convert_pdf_bytes_to_html;
use serde::Serialize;
use std::fs;
use tauri::ipc::{InvokeBody, Request};
use tauri::AppHandle;

#[derive(Debug, Serialize)]
pub struct PdfToDocsResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "pageCount")]
    pub page_count: Option<usize>,
    #[serde(rename = "blockCount")]
    pub block_count: Option<usize>,
    #[serde(rename = "imageCount")]
    pub image_count: Option<usize>,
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
pub async fn pdf_convert_to_docs(
    app: AppHandle,
    request: Request<'_>,
) -> Result<PdfToDocsResult, String> {
    let raw_title = header_decoded(&request, "x-title").unwrap_or_else(|| "Converted PDF".to_string());
    let src_bytes = match extract_source_bytes(&request) {
        Ok(b) => b,
        Err(e) => {
            return Ok(PdfToDocsResult {
                success: false,
                file_path: None,
                file_name: None,
                page_count: None,
                block_count: None,
                image_count: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || match convert_pdf_bytes_to_html(Some(&app), &src_bytes) {
        Ok(out) => {
            let clean_title = sanitize_doc_title(
                raw_title.strip_suffix(".pdf").unwrap_or(&raw_title),
            );
            let docs_dir = get_solstice_docs_dir(&app);
            let doc_path = get_unique_doc_path(&docs_dir, &clean_title, "html", None);
            let file_name = doc_path
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_else(|| format!("{}.html", clean_title));

            match atomic_write_file(&doc_path, out.html.as_bytes()) {
                Ok(()) => PdfToDocsResult {
                    success: true,
                    file_path: Some(doc_path.to_string_lossy().to_string()),
                    file_name: Some(file_name),
                    page_count: Some(out.page_count),
                    block_count: Some(out.block_count),
                    image_count: Some(out.image_count),
                    error: None,
                },
                Err(e) => PdfToDocsResult {
                    success: false,
                    file_path: None,
                    file_name: None,
                    page_count: None,
                    block_count: None,
                    image_count: None,
                    error: Some(e),
                },
            }
        }
        Err(e) => PdfToDocsResult {
            success: false,
            file_path: None,
            file_name: None,
            page_count: None,
            block_count: None,
            image_count: None,
            error: Some(e),
        },
    })
    .await
    .map_err(|e| format!("PDF-to-Docs worker failed: {}", e))
}
