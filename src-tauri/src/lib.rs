pub mod commands;
pub mod converter_commands;
pub mod file_converter;
pub mod file_preview;
pub mod docs_commands;
pub mod docs_engine;
pub mod docs_save;
pub mod docs_types;
pub mod engine_paths;
pub mod ffmpeg_engine;
pub mod font_commands;
pub mod font_engine;
pub mod font_types;
pub mod gallerydl_commands;
pub mod gallerydl_engine;
pub mod image_engine;
pub mod lecture_vision;
pub mod pdf_annotation_store;
pub mod pdf_build_engine;
pub mod pdf_commands;
pub mod pdf_docs_bridge;
pub mod pdf_engine;
pub mod pdf_ocr_commands;
pub mod pdf_pdfium_commands;
pub mod pdf_qpdf_commands;
pub mod pdf_raw_commands;
pub mod pdf_tool_commands;
pub mod pdf_writer;
pub mod pdfium_engine;
pub mod pdfium_fonts;
pub mod pdfium_forms;
pub mod pdfium_redact;
pub mod pdfium_text_apply;
pub mod pdfium_text_edit;
pub mod pdfium_text_helpers;
pub mod pdfium_to_docs;
pub mod pdfium_to_docs_html;
#[cfg(test)]
mod pdfium_text_tests;
pub mod photo_ai_commands;
pub mod photo_ai_models;
pub mod photo_ai_progress;
pub mod photo_ai_rembg;
pub mod photo_ai_upscale;
pub mod photo_ai_upscale_tiles;
pub mod photo_cleanup;
pub mod photo_commands;
pub mod photo_engine;
pub mod photo_export;
pub mod photo_types;
pub mod preview_cache;
pub mod qpdf_engine;
pub mod recipes_commands;
pub mod recipes_io;
pub mod recipes_logo;
pub mod recipes_runner;
pub mod recipes_steps;
pub mod recipes_store;
pub mod recipes_types;
pub mod tesseract_engine;
pub mod toolbox_commands;
pub mod toolbox_history;
pub mod whiteboard_commands;
pub mod whiteboard_engine;
pub mod whiteboard_types;
pub mod window_close;
pub mod workspace_commands;
pub mod ytdlp_commands;
pub mod ytdlp_engine;

use commands::*;
use converter_commands::*;
use file_preview::*;
use docs_commands::*;
use font_commands::*;
use gallerydl_commands::*;
use image_engine::*;
use pdf_annotation_store::*;
use pdf_build_engine::*;
use pdf_commands::*;
use pdf_docs_bridge::*;
use pdf_ocr_commands::*;
use pdf_pdfium_commands::*;
use pdf_qpdf_commands::*;
use pdf_raw_commands::*;
use pdf_tool_commands::*;
use photo_ai_commands::*;
use photo_ai_models::PhotoAiDownloadState;
use photo_ai_progress::PhotoAiJobState;
use photo_commands::*;
use photo_export::*;
use preview_cache::*;
use recipes_commands::*;
use recipes_io::RecipesCancelState;
use toolbox_commands::*;
use whiteboard_commands::*;
use window_close::{cancel_close, close_window, handle_window_event, CloseHandshakeState};
use workspace_commands::{get_solstice_storage_info, open_solstice_folder};
use ytdlp_commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .manage(CloseHandshakeState::default())
        .manage(ToolboxCancelState::default())
        .manage(ConverterCancelState::default())
        .manage(YtdlpCancelState::default())
        .manage(GalleryDlCancelState::default())
        .manage(PhotoAiDownloadState::default())
        .manage(PhotoAiJobState::default())
        .manage(RecipesCancelState::default())
        .on_window_event(|window, event| {
            handle_window_event(window, event);
        })
        .invoke_handler(tauri::generate_handler![
            get_app_version,
            get_solstice_storage_info,
            open_solstice_folder,
            get_active_tools,
            open_tool_window,
            close_window,
            cancel_close,
            minimize_window,
            maximize_window,
            get_recent_files,
            get_file_preview,
            preview_cache_get,
            preview_cache_put,
            image_generate_thumbnail,
            get_installed_fonts,
            pdf_open_file,
            pdf_prepare_working_copy,
            pdf_load_editor_state,
            pdf_save_editor_state,
            pdf_ensure_clean_base_raw,
            pdf_read_clean_base_raw,
            pdf_clear_editor_state,
            pdf_read_file,
            pdf_read_file_raw,
            pdf_save_file,
            pdf_save_file_raw,
            pdf_export_file,
            pdf_export_file_raw,
            pdf_qpdf_protect,
            pdf_qpdf_unlock,
            pdf_qpdf_compress,
            pdf_qpdf_normalize,
            pdf_ocr_list_languages,
            pdf_ocr_save_language,
            pdf_ocr_create_doc,
            pdf_ocr_run,
            pdf_inspect_forms,
            pdf_apply_forms,
            pdf_flatten_document,
            pdf_apply_redactions,
            pdf_inspect_page_text,
            pdf_apply_text_edits,
            pdf_convert_to_docs,
            pdf_convert_images_native,
            pdf_pick_export_folder,
            pdf_write_binary_to_folder,
            pdf_rename_file,
            pdf_select_files,
            pdf_select_images,
            pdf_save_files_to_folder,
            reveal_in_folder,
            delete_file,
            docs_open_file,
            docs_save_file,
            docs_auto_save,
            docs_export_file,
            whiteboard_open_file,
            whiteboard_save_file,
            whiteboard_auto_save,
            whiteboard_export_file,
            photo_pick_image_files,
            photo_open_file,
            photo_import_layer_image,
            photo_read_asset_raw,
            photo_save_asset_raw,
            photo_save_rgba_asset_raw,
            photo_create_project,
            photo_save_project,
            photo_list_recent,
            photo_rename_project,
            photo_export_asset,
            photo_export_rgba_raw,
            photo_ai_get_capabilities,
            photo_ai_download_model,
            photo_ai_cancel_download,
            photo_ai_cancel_job,
            photo_ai_discard_asset,
            photo_ai_delete_model,
            photo_ai_upscale_asset,
            photo_ai_upscale_rgba_raw,
            photo_ai_remove_bg_asset,
            photo_ai_remove_bg_rgba_raw,
            save_installed_font,
            import_local_font,
            delete_installed_font,
            recipes_list,
            recipes_save,
            recipes_delete,
            recipes_pick_input_files,
            recipes_pick_input_folder,
            recipes_pick_export_folder,
            recipes_pick_logo,
            recipes_read_logo_preview,
            recipes_remove_logo_bg,
            recipes_read_sample_image,
            recipes_pick_sample_image,
            recipes_cancel_run,
            recipes_run,
            toolbox_pick_video,
            toolbox_probe_video,
            toolbox_extract_lecture_slides,
            toolbox_cancel_lecture_scan,
            toolbox_preview_video_frame,
            toolbox_nudge_slide_frame,
            toolbox_read_slide_full,
            toolbox_build_lecture_pdf,
            toolbox_default_download_dir,
            toolbox_pick_download_folder,
            toolbox_probe_media_url,
            toolbox_download_media,
            toolbox_cancel_media_download,
            toolbox_history_list,
            toolbox_history_remove,
            toolbox_history_clear,
            toolbox_open_output_file,
            toolbox_probe_gallery_url,
            toolbox_download_gallery,
            toolbox_cancel_gallery_download,
            toolbox_pick_convert_files,
            toolbox_pick_convert_folder,
            toolbox_inspect_convert_files,
            toolbox_run_file_convert,
            toolbox_cancel_file_convert,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
