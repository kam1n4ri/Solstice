use crate::docs_engine::{get_solstice_docs_dir, get_unique_doc_path, sanitize_doc_title};
use crate::pdf_annotation_store::atomic_write_file;
use crate::pdf_engine::{normalize_path, save_working_pdf};
use crate::pdfium_engine::render_pdf_pages_for_ocr;
use crate::qpdf_engine::{run_qpdf, QpdfJobDir};
use crate::tesseract_engine::{
    list_installed_languages, ocr_image_to_pdf_and_text, prepare_tessdata_for_langs,
    save_user_language_model, validate_lang_code,
};
use serde::Serialize;
use std::fs;
use std::path::Path;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
pub struct PdfOcrProgressEvent {
    pub stage: String,
    #[serde(rename = "currentPage")]
    pub current_page: usize,
    #[serde(rename = "totalPages")]
    pub total_pages: usize,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct PdfOcrResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "fileName")]
    pub file_name: Option<String>,
    #[serde(rename = "fileSize")]
    pub file_size: Option<u64>,
    #[serde(rename = "pageCount")]
    pub page_count: Option<usize>,
    #[serde(rename = "ocrPageCount")]
    pub ocr_page_count: Option<usize>,
    #[serde(rename = "skippedPageCount")]
    pub skipped_page_count: Option<usize>,
    #[serde(rename = "extractedText")]
    pub extracted_text: Option<String>,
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

fn emit_progress(app: &AppHandle, stage: &str, current: usize, total: usize, message: String) {
    let _ = app.emit(
        "pdf-ocr-progress",
        PdfOcrProgressEvent {
            stage: stage.to_string(),
            current_page: current,
            total_pages: total,
            message,
        },
    );
}

fn extract_single_pdf_page(
    app: &AppHandle,
    source_pdf: &Path,
    page_num: usize,
    out_pdf: &Path,
) -> Result<(), String> {
    let args = vec![
        source_pdf.to_string_lossy().to_string(),
        "--pages".to_string(),
        ".".to_string(),
        page_num.to_string(),
        "--".to_string(),
        out_pdf.to_string_lossy().to_string(),
    ];
    run_qpdf(Some(app), &args)?;
    Ok(())
}

fn merge_ocr_pages(app: &AppHandle, page_pdfs: &[std::path::PathBuf], out_pdf: &Path) -> Result<(), String> {
    if page_pdfs.len() == 1 {
        let args = vec![
            page_pdfs[0].to_string_lossy().to_string(),
            "--compress-streams=y".to_string(),
            "--object-streams=generate".to_string(),
            out_pdf.to_string_lossy().to_string(),
        ];
        run_qpdf(Some(app), &args)?;
        return Ok(());
    }

    let mut args = vec!["--empty".to_string(), "--pages".to_string()];
    for p in page_pdfs {
        args.push(p.to_string_lossy().to_string());
    }
    args.push("--".to_string());
    args.push("--compress-streams=y".to_string());
    args.push("--object-streams=generate".to_string());
    args.push(out_pdf.to_string_lossy().to_string());
    run_qpdf(Some(app), &args)?;
    Ok(())
}

#[tauri::command]
pub async fn pdf_ocr_list_languages(app: AppHandle) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || list_installed_languages(Some(&app)))
        .await
        .map_err(|e| format!("Failed to list OCR languages: {}", e))
}

#[tauri::command]
pub async fn pdf_ocr_save_language(
    app: AppHandle,
    request: Request<'_>,
) -> Result<Vec<String>, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected language model binary payload.".to_string());
    };
    let code = header_decoded(&request, "x-lang-code")
        .ok_or_else(|| "Missing OCR language code header.".to_string())?;
    let data = bytes.to_vec();
    tauri::async_runtime::spawn_blocking(move || save_user_language_model(&app, &code, &data))
        .await
        .map_err(|e| format!("Failed to save OCR language: {}", e))?
}

#[tauri::command]
pub async fn pdf_ocr_create_doc(
    app: AppHandle,
    title: String,
    text: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let docs_dir = get_solstice_docs_dir(&app);
        let stem = sanitize_doc_title(&title);
        let dest = get_unique_doc_path(&docs_dir, &stem, "txt", None);
        atomic_write_file(&dest, text.as_bytes())?;
        Ok(normalize_path(&dest))
    })
    .await
    .map_err(|e| format!("Failed to create Docs file from OCR text: {}", e))?
}

#[tauri::command]
pub async fn pdf_ocr_run(app: AppHandle, request: Request<'_>) -> Result<PdfOcrResult, String> {
    let raw_lang = header_decoded(&request, "x-lang").unwrap_or_else(|| "eng".to_string());
    let dpi: u16 = header_decoded(&request, "x-dpi")
        .and_then(|v| v.parse::<u16>().ok())
        .unwrap_or(200)
        .clamp(120, 350);
    let skip_text_pages = header_decoded(&request, "x-skip-text-pages").as_deref() == Some("true");
    let default_name =
        header_decoded(&request, "x-default-name").unwrap_or_else(|| "Searchable.pdf".to_string());

    let src_bytes = match extract_source_bytes(&request) {
        Ok(b) => b,
        Err(e) => {
            return Ok(PdfOcrResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                page_count: None,
                ocr_page_count: None,
                skipped_page_count: None,
                extracted_text: None,
                error: Some(e),
            });
        }
    };

    tauri::async_runtime::spawn_blocking(move || {
        let langs: Result<Vec<String>, String> = raw_lang
            .split('+')
            .map(validate_lang_code)
            .collect();
        let langs = match langs {
            Ok(l) if !l.is_empty() => l,
            Ok(_) => vec!["eng".to_string()],
            Err(e) => {
                return PdfOcrResult {
                    success: false,
                    file_path: None,
                    file_name: None,
                    file_size: None,
                    page_count: None,
                    ocr_page_count: None,
                    skipped_page_count: None,
                    extracted_text: None,
                    error: Some(e),
                };
            }
        };
        let lang_arg = langs.join("+");

        let run_inner = || -> Result<PdfOcrResult, String> {
            let job = QpdfJobDir::create()?;
            let tessdata_dir =
                prepare_tessdata_for_langs(Some(&app), &langs, &job.file("tessdata"))?;
            let source_pdf = job.file("source.pdf");
            fs::write(&source_pdf, &src_bytes)
                .map_err(|e| format!("Failed to stage PDF for OCR: {}", e))?;

            let render_dir = job.file("pages");
            fs::create_dir_all(&render_dir)
                .map_err(|e| format!("Failed to prepare page render folder: {}", e))?;

            emit_progress(&app, "rendering", 0, 1, "Preparing pages for OCR...".to_string());
            let pages = render_pdf_pages_for_ocr(
                Some(&app),
                &src_bytes,
                dpi,
                skip_text_pages,
                &render_dir,
                |curr, total| {
                    emit_progress(
                        &app,
                        "rendering",
                        curr,
                        total,
                        format!("Preparing page {} of {}...", curr, total),
                    );
                },
            )?;

            let total_pages = pages.len();
            let mut merged_inputs = Vec::with_capacity(total_pages);
            let mut text_sections = Vec::with_capacity(total_pages);
            let mut ocr_count = 0usize;
            let mut skipped_count = 0usize;

            for page in pages {
                emit_progress(
                    &app,
                    "recognizing",
                    page.page_number,
                    total_pages,
                    format!("Recognizing text on page {} of {}...", page.page_number, total_pages),
                );
                let out_prefix = job.file(&format!("ocr_{:04}", page.page_number));

                if page.skipped_ocr {
                    let single_pdf = job.file(&format!("orig_{:04}.pdf", page.page_number));
                    extract_single_pdf_page(&app, &source_pdf, page.page_number, &single_pdf)?;
                    merged_inputs.push(single_pdf);
                    if !page.existing_text.is_empty() {
                        text_sections.push(format!("--- Page {} ---\n{}", page.page_number, page.existing_text));
                    }
                    skipped_count += 1;
                } else if let Some(img_path) = page.image_path {
                    let (page_pdf, text) = ocr_image_to_pdf_and_text(
                        Some(&app),
                        &img_path,
                        &out_prefix,
                        &lang_arg,
                        page.effective_dpi,
                        &tessdata_dir,
                    )?;
                    merged_inputs.push(page_pdf);
                    let trimmed = text.trim();
                    if !trimmed.is_empty() {
                        text_sections.push(format!("--- Page {} ---\n{}", page.page_number, trimmed));
                    }
                    ocr_count += 1;
                }
            }

            emit_progress(&app, "merging", total_pages, total_pages, "Building searchable PDF...".to_string());
            let final_pdf = job.file("searchable.pdf");
            merge_ocr_pages(&app, &merged_inputs, &final_pdf)?;
            let out_bytes =
                fs::read(&final_pdf).map_err(|e| format!("Failed to read OCR PDF: {}", e))?;
            let file_size = out_bytes.len() as u64;
            let (saved_path, saved_name) =
                save_working_pdf(&app, None, Some(default_name), None, &out_bytes)?;

            Ok(PdfOcrResult {
                success: true,
                file_path: Some(saved_path),
                file_name: Some(saved_name),
                file_size: Some(file_size),
                page_count: Some(total_pages),
                ocr_page_count: Some(ocr_count),
                skipped_page_count: Some(skipped_count),
                extracted_text: Some(text_sections.join("\n\n")),
                error: None,
            })
        };

        match run_inner() {
            Ok(res) => res,
            Err(e) => PdfOcrResult {
                success: false,
                file_path: None,
                file_name: None,
                file_size: None,
                page_count: None,
                ocr_page_count: None,
                skipped_page_count: None,
                extracted_text: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("OCR worker failed: {}", e))
}
