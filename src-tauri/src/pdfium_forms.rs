use crate::pdfium_engine::bind_pdfium;
use pdfium_render::prelude::*;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

#[derive(Debug, Clone, Serialize)]
pub struct PdfFormFieldInfo {
    pub id: String,
    #[serde(rename = "pageNumber")]
    pub page_number: usize,
    #[serde(rename = "annotIndex")]
    pub annot_index: usize,
    pub name: String,
    #[serde(rename = "fieldType")]
    pub field_type: String,
    #[serde(rename = "xRatio")]
    pub x_ratio: f32,
    #[serde(rename = "yRatio")]
    pub y_ratio: f32,
    #[serde(rename = "widthRatio")]
    pub width_ratio: f32,
    #[serde(rename = "heightRatio")]
    pub height_ratio: f32,
    pub value: String,
    pub checked: bool,
    pub multiline: bool,
    #[serde(rename = "readOnly")]
    pub read_only: bool,
    pub options: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PdfFormFieldUpdate {
    pub id: String,
    #[serde(rename = "pageNumber")]
    pub page_number: usize,
    #[serde(rename = "annotIndex")]
    pub annot_index: usize,
    pub name: String,
    #[serde(rename = "fieldType")]
    pub field_type: String,
    pub value: String,
    pub checked: bool,
}

fn page_base_box(page: &PdfPage<'_>) -> (f32, f32, f32, f32) {
    let rect = page
        .boundaries()
        .crop()
        .or_else(|_| page.boundaries().media())
        .map(|b| b.bounds)
        .unwrap_or_else(|_| {
            PdfRect::new_from_values(0.0, 0.0, page.height().value, page.width().value)
        });
    let left = rect.left().value;
    let bottom = rect.bottom().value;
    let width = (rect.right().value - left).max(1.0);
    let height = (rect.top().value - bottom).max(1.0);
    (left, bottom, width, height)
}

/// Inspects interactive AcroForm fields across all pages using native PDFium.
pub fn inspect_form_fields(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
) -> Result<Vec<PdfFormFieldInfo>, String> {
    let pdfium = bind_pdfium(app)?;
    let document = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Failed to open PDF for form inspection: {:?}", e))?;

    if document.form().is_none() {
        return Ok(Vec::new());
    }

    let mut out = Vec::new();
    for (page_idx, page) in document.pages().iter().enumerate() {
        let page_num = page_idx + 1;
        let (box_left, box_bottom, box_w, box_h) = page_base_box(&page);

        for (annot_idx, annot) in page.annotations().iter().enumerate() {
            let Some(widget) = annot.as_widget_annotation() else {
                continue;
            };
            let Some(field) = widget.form_field() else {
                continue;
            };
            let Ok(bounds) = annot.bounds() else {
                continue;
            };

            let x_ratio = ((bounds.left().value - box_left) / box_w).clamp(0.0, 1.0);
            let y_ratio =
                ((box_bottom + box_h - bounds.top().value) / box_h).clamp(0.0, 1.0);
            let width_ratio = ((bounds.right().value - bounds.left().value) / box_w).clamp(0.005, 1.0);
            let height_ratio = ((bounds.top().value - bounds.bottom().value) / box_h).clamp(0.005, 1.0);

            let name = field.name().unwrap_or_else(|| format!("field_{}_{}", page_num, annot_idx));
            let read_only = field.is_read_only();
            let id = format!("{}:{}", page_num, annot_idx);

            let (field_type, value, checked, multiline, options) = match field {
                PdfFormField::Text(t) => (
                    "text".to_string(),
                    t.value().unwrap_or_default(),
                    false,
                    t.is_multiline(),
                    Vec::new(),
                ),
                PdfFormField::Checkbox(c) => (
                    "checkbox".to_string(),
                    c.group_value().unwrap_or_default(),
                    c.is_checked().unwrap_or(false),
                    false,
                    Vec::new(),
                ),
                PdfFormField::RadioButton(r) => (
                    "radio".to_string(),
                    r.group_value().unwrap_or_default(),
                    r.is_checked().unwrap_or(false),
                    false,
                    Vec::new(),
                ),
                PdfFormField::ComboBox(cb) => (
                    "combo".to_string(),
                    cb.value().unwrap_or_default(),
                    false,
                    false,
                    cb.options()
                        .iter()
                        .filter_map(|o| o.label().cloned())
                        .collect(),
                ),
                PdfFormField::ListBox(lb) => (
                    "list".to_string(),
                    lb.value().unwrap_or_default(),
                    false,
                    false,
                    lb.options()
                        .iter()
                        .filter_map(|o| o.label().cloned())
                        .collect(),
                ),
                _ => continue,
            };

            out.push(PdfFormFieldInfo {
                id,
                page_number: page_num,
                annot_index: annot_idx,
                name,
                field_type,
                x_ratio,
                y_ratio,
                width_ratio,
                height_ratio,
                value,
                checked,
                multiline,
                read_only,
                options,
            });
        }
    }

    Ok(out)
}

/// Writes updated form values and optionally flattens all pages natively via PDFium.
pub fn apply_form_updates(
    app: Option<&AppHandle>,
    pdf_bytes: &[u8],
    updates: &[PdfFormFieldUpdate],
    flatten: bool,
) -> Result<Vec<u8>, String> {
    let pdfium = bind_pdfium(app)?;
    let mut document = pdfium
        .load_pdf_from_byte_slice(pdf_bytes, None)
        .map_err(|e| format!("Failed to open PDF for form update: {:?}", e))?;

    for (page_idx, mut page) in document.pages_mut().iter().enumerate() {
        let page_num = page_idx + 1;
        let page_updates: Vec<&PdfFormFieldUpdate> = updates
            .iter()
            .filter(|u| u.page_number == page_num)
            .collect();

        if !page_updates.is_empty() {
            for (annot_idx, mut annot) in page.annotations_mut().iter().enumerate() {
                let Some(widget) = annot.as_widget_annotation_mut() else {
                    continue;
                };
                let Some(field) = widget.form_field_mut() else {
                    continue;
                };
                let field_name = field.name().unwrap_or_default();
                let Some(update) = page_updates.iter().find(|u| {
                    u.annot_index == annot_idx
                        || (!field_name.is_empty() && u.name == field_name && u.field_type == "text")
                }) else {
                    continue;
                };

                match field {
                    PdfFormField::Text(t) => {
                        let _ = t.set_value(&update.value);
                    }
                    PdfFormField::Checkbox(c) => {
                        let _ = c.set_checked(update.checked);
                    }
                    PdfFormField::RadioButton(r) => {
                        if update.checked {
                            let _ = r.set_checked();
                        }
                    }
                    _ => {}
                }
            }
        }

        if flatten {
            page.flatten()
                .map_err(|e| format!("Failed to flatten page {}: {:?}", page_num, e))?;
        }
    }

    document
        .save_to_bytes()
        .map_err(|e| format!("Failed to serialize updated PDF form: {:?}", e))
}

/// Flattens interactive form fields and annotations across every page into static PDF content.
pub fn flatten_pdf_bytes(app: Option<&AppHandle>, pdf_bytes: &[u8]) -> Result<Vec<u8>, String> {
    apply_form_updates(app, pdf_bytes, &[], true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn inspect_and_flatten_handles_standard_pdf_cleanly() {
        let img = crate::pdf_writer::PreparedImage::FlateRgb {
            width: 32,
            height: 32,
            rgb_zlib: {
                use std::io::Write;
                let mut enc =
                    flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
                enc.write_all(&vec![255u8; 32 * 32 * 3]).unwrap();
                enc.finish().unwrap()
            },
            alpha_zlib: None,
        };
        let pdf = crate::pdf_writer::serialize_images_pdf(&[img], "a4-contain", "portrait", 12.0);
        let fields = inspect_form_fields(None, &pdf).unwrap();
        assert!(fields.is_empty());
        let flattened = flatten_pdf_bytes(None, &pdf).unwrap();
        assert!(flattened.starts_with(b"%PDF-"));
    }
}
