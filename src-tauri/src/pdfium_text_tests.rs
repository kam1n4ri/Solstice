use crate::pdfium_engine::bind_pdfium;
use crate::pdfium_text_apply::apply_text_edits;
use crate::pdfium_text_edit::inspect_page_text_blocks;
use crate::pdfium_text_helpers::{PdfLineRect, PdfTextEditOperation};
use pdfium_render::prelude::*;

fn build_pdf_with_lines(lines: &[(&str, f32, f32, f32)]) -> Vec<u8> {
    let pdfium = bind_pdfium(None).expect("PDFium should bind in tests");
    let mut doc = pdfium.create_new_pdf().expect("create pdf");
    let font = doc.fonts_mut().helvetica();
    {
        let mut page = doc
            .pages_mut()
            .create_page_at_end(PdfPagePaperSize::a4())
            .expect("create page");
        for &(text, x, y, size) in lines {
            page.objects_mut()
                .create_text_object(
                    PdfPoints::new(x),
                    PdfPoints::new(y),
                    text,
                    font,
                    PdfPoints::new(size),
                )
                .expect("text object");
        }
        page.regenerate_content().expect("regen");
    }
    doc.save_to_bytes().expect("save bytes")
}

#[test]
fn groups_multiline_paragraph_and_replaces_with_unicode_math_and_currency() {
    let src = build_pdf_with_lines(&[
        ("Circular motion covers angular velocity and", 72.0, 740.0, 13.0),
        ("centripetal force acting on a moving body", 72.0, 722.0, 13.0),
        ("along a curved trajectory.", 72.0, 704.0, 13.0),
    ]);

    let blocks = inspect_page_text_blocks(None, &src, 1).expect("inspect paragraph");
    assert_eq!(blocks.len(), 1, "consecutive prose lines should merge into 1 paragraph");
    let para = &blocks[0];
    assert_eq!(para.line_rects.len(), 3);
    assert!(para.text.contains("Circular motion") && para.text.contains("curved trajectory."));
    assert!(para.line_height_ratio > 1.1 && para.line_height_ratio < 1.7);

    let unicode_replacement = "Angle θ = π/2, √4 = 2 → Cost ₹500";
    let edited = apply_text_edits(
        None,
        &src,
        &[PdfTextEditOperation {
            id: para.id.clone(),
            page_number: 1,
            orig_x_ratio: para.x_ratio,
            orig_y_ratio: para.y_ratio,
            orig_width_ratio: para.width_ratio,
            orig_height_ratio: para.height_ratio,
            orig_line_rects: para.line_rects.clone(),
            x_ratio: para.x_ratio,
            y_ratio: para.y_ratio,
            width_ratio: para.width_ratio,
            height_ratio: para.height_ratio,
            baseline_offset_ratio: Some(para.baseline_offset_ratio),
            line_height_ratio: Some(para.line_height_ratio),
            orig_text: para.text.clone(),
            new_text: unicode_replacement.to_string(),
            font_size: para.font_size,
            font_family: "sans".to_string(),
            bold: false,
            italic: false,
            color: para.color.clone(),
            bg_color: para.bg_color.clone(),
        }],
    )
    .expect("apply unicode edit");

    let reopened = inspect_page_text_blocks(None, &edited, 1).expect("re-inspect");
    let joined: String = reopened.iter().map(|b| b.text.as_str()).collect::<Vec<_>>().join(" ");
    assert!(joined.contains("θ"), "expected Greek theta in: {}", joined);
    assert!(joined.contains("π"), "expected Greek pi in: {}", joined);
    assert!(joined.contains("√4"), "expected sqrt in: {}", joined);
    assert!(joined.contains("→"), "expected arrow in: {}", joined);
    assert!(joined.contains("₹500"), "expected rupee symbol in: {}", joined);
    assert!(!joined.contains("Circular motion"));
}

#[test]
fn splits_partially_overlapping_text_object_preserving_neighbors() {
    let src = build_pdf_with_lines(&[("Invoice Alpha   Total 100", 72.0, 720.0, 14.0)]);
    let blocks = inspect_page_text_blocks(None, &src, 1).expect("inspect");
    let line = &blocks[0];

    // Edit ONLY the right ~42% ("Total 100") of the single PDF text object
    let sub_x = line.x_ratio + line.width_ratio * 0.58;
    let sub_w = line.width_ratio * 0.45;
    let partial_rect = PdfLineRect {
        x_ratio: sub_x,
        y_ratio: line.y_ratio,
        width_ratio: sub_w,
        height_ratio: line.height_ratio,
    };

    let edited = apply_text_edits(
        None,
        &src,
        &[PdfTextEditOperation {
            id: "partial-1".to_string(),
            page_number: 1,
            orig_x_ratio: sub_x,
            orig_y_ratio: line.y_ratio,
            orig_width_ratio: sub_w,
            orig_height_ratio: line.height_ratio,
            orig_line_rects: vec![partial_rect],
            x_ratio: sub_x,
            y_ratio: line.y_ratio,
            width_ratio: sub_w + 0.1,
            height_ratio: line.height_ratio,
            baseline_offset_ratio: Some(line.baseline_offset_ratio),
            line_height_ratio: Some(1.24),
            orig_text: "Total 100".to_string(),
            new_text: "Total 250".to_string(),
            font_size: line.font_size,
            font_family: "sans".to_string(),
            bold: false,
            italic: false,
            color: line.color.clone(),
            bg_color: line.bg_color.clone(),
        }],
    )
    .expect("apply partial split edit");

    let reopened = inspect_page_text_blocks(None, &edited, 1).expect("re-inspect");
    let joined: String = reopened.iter().map(|b| b.text.as_str()).collect::<Vec<_>>().join(" ");
    assert!(joined.contains("Invoice Alpha"), "untouched prefix lost: {}", joined);
    assert!(joined.contains("Total 250"), "replacement missing: {}", joined);
    assert!(!joined.contains("100"), "old number leaked: {}", joined);
}

#[test]
fn clears_existing_pdf_text_when_new_text_is_empty() {
    let src = build_pdf_with_lines(&[("Temporary Draft Label", 72.0, 700.0, 16.0)]);
    let blocks = inspect_page_text_blocks(None, &src, 1).expect("inspect");
    let target = &blocks[0];

    let cleared = apply_text_edits(
        None,
        &src,
        &[PdfTextEditOperation {
            id: target.id.clone(),
            page_number: 1,
            orig_x_ratio: target.x_ratio,
            orig_y_ratio: target.y_ratio,
            orig_width_ratio: target.width_ratio,
            orig_height_ratio: target.height_ratio,
            orig_line_rects: target.line_rects.clone(),
            x_ratio: target.x_ratio,
            y_ratio: target.y_ratio,
            width_ratio: target.width_ratio,
            height_ratio: target.height_ratio,
            baseline_offset_ratio: Some(target.baseline_offset_ratio),
            line_height_ratio: Some(target.line_height_ratio),
            orig_text: target.text.clone(),
            new_text: String::new(),
            font_size: target.font_size,
            font_family: "sans".to_string(),
            bold: false,
            italic: false,
            color: target.color.clone(),
            bg_color: target.bg_color.clone(),
        }],
    )
    .expect("clear text");

    let reopened = inspect_page_text_blocks(None, &cleared, 1).expect("re-inspect");
    assert!(reopened.is_empty());
}
