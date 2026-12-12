use crate::pdfium_to_docs::{DocLine, PageFigure};
use std::collections::HashMap;

fn escape_html(raw: &str) -> String {
    raw.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn format_inline_html(text: &str, bold: bool, italic: bool, color: &str) -> String {
    let mut out = escape_html(text);
    let c = color.to_ascii_lowercase();
    if c != "#000000" && c != "#141416" && c != "#111111" && c != "#222222" && c != "#ffffff" {
        out = format!(r#"<span style="color:{}">{}</span>"#, c, out);
    }
    if italic {
        out = format!("<em>{}</em>", out);
    }
    if bold {
        out = format!("<strong>{}</strong>", out);
    }
    out
}

fn strip_bullet_prefix(text: &str) -> Option<&str> {
    let t = text.trim_start();
    for p in ["• ", "▪ ", "‣ ", "◦ ", "- ", "– ", "* "] {
        if let Some(rest) = t.strip_prefix(p) {
            return Some(rest.trim_start());
        }
    }
    if let Some(rest) = t.strip_prefix('•') {
        return Some(rest.trim_start());
    }
    None
}

fn strip_numbered_prefix(text: &str) -> Option<&str> {
    let t = text.trim_start();
    let bytes = t.as_bytes();
    let mut i = 0;
    while i < bytes.len() && bytes[i].is_ascii_digit() {
        i += 1;
    }
    if (1..=3).contains(&i)
        && i + 1 < bytes.len()
        && (bytes[i] == b'.' || bytes[i] == b')')
        && bytes[i + 1] == b' '
    {
        return Some(t[i + 2..].trim_start());
    }
    None
}

fn estimate_body_font_size(pages_lines: &[Vec<DocLine>]) -> f32 {
    let mut hist: HashMap<i32, usize> = HashMap::new();
    for lines in pages_lines {
        for l in lines {
            let bucket = (l.font_size * 2.0).round() as i32;
            *hist.entry(bucket).or_insert(0) += l.text.chars().count();
        }
    }
    hist.into_iter()
        .max_by_key(|(_, count)| *count)
        .map(|(bucket, _)| (bucket as f32 / 2.0).clamp(8.5, 18.0))
        .unwrap_or(11.5)
}

fn append_reflowed_text(target: &mut String, next: &str) {
    if target.ends_with('-') && next.chars().next().map_or(false, |c| c.is_ascii_lowercase()) {
        target.pop();
        target.push_str(next);
    } else {
        if !target.is_empty() && !target.ends_with(' ') {
            target.push(' ');
        }
        target.push_str(next);
    }
}

pub fn build_structured_html(
    pages_lines: Vec<Vec<DocLine>>,
    pages_figures: Vec<Vec<PageFigure>>,
) -> (String, usize) {
    let body_pt = estimate_body_font_size(&pages_lines);
    let mut html_parts: Vec<String> = Vec::new();
    let mut block_count = 0usize;

    for (page_idx, lines) in pages_lines.into_iter().enumerate() {
        if page_idx > 0 && !html_parts.is_empty() {
            html_parts.push("<hr>".to_string());
        }
        let mut fig_iter = pages_figures[page_idx].iter().peekable();
        let mut active_list: Option<&'static str> = None;
        let mut para_buf = String::new();
        let mut para_meta: Option<(f32, f32, bool, bool, String)> = None;

        let flush_para = |buf: &mut String,
                          meta: &mut Option<(f32, f32, bool, bool, String)>,
                          out: &mut Vec<String>,
                          count: &mut usize| {
            if !buf.trim().is_empty() {
                let (_, _, bold, italic, color) =
                    meta.take().unwrap_or((0.0, 0.0, false, false, "#141416".to_string()));
                out.push(format!("<p>{}</p>", format_inline_html(buf.trim(), bold, italic, &color)));
                *count += 1;
            }
            buf.clear();
            *meta = None;
        };

        let close_list = |list: &mut Option<&'static str>, out: &mut Vec<String>| {
            if let Some(tag) = list.take() {
                out.push(format!("</{}>", tag));
            }
        };

        for line in lines {
            while let Some(fig) = fig_iter.peek() {
                if fig.top >= line.top {
                    flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
                    close_list(&mut active_list, &mut html_parts);
                    html_parts.push(format!(r#"<p><img src="{}" alt="PDF figure" /></p>"#, fig.data_url));
                    block_count += 1;
                    fig_iter.next();
                } else {
                    break;
                }
            }

            if line.font_size >= body_pt * 1.48 && line.text.len() <= 140 {
                flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
                close_list(&mut active_list, &mut html_parts);
                html_parts.push(format!("<h1>{}</h1>", escape_html(&line.text)));
                block_count += 1;
                continue;
            }
            if line.font_size >= body_pt * 1.22 && line.text.len() <= 160 {
                flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
                close_list(&mut active_list, &mut html_parts);
                html_parts.push(format!("<h2>{}</h2>", escape_html(&line.text)));
                block_count += 1;
                continue;
            }
            if line.bold && line.font_size >= body_pt * 1.06 && line.text.len() <= 120 {
                flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
                close_list(&mut active_list, &mut html_parts);
                html_parts.push(format!("<h3>{}</h3>", escape_html(&line.text)));
                block_count += 1;
                continue;
            }

            if let Some(item) = strip_bullet_prefix(&line.text) {
                flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
                if active_list != Some("ul") {
                    close_list(&mut active_list, &mut html_parts);
                    html_parts.push("<ul>".to_string());
                    active_list = Some("ul");
                }
                html_parts.push(format!(
                    "<li>{}</li>",
                    format_inline_html(item, line.bold, line.italic, &line.color)
                ));
                block_count += 1;
                continue;
            }

            if let Some(item) = strip_numbered_prefix(&line.text) {
                flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
                if active_list != Some("ol") {
                    close_list(&mut active_list, &mut html_parts);
                    html_parts.push("<ol>".to_string());
                    active_list = Some("ol");
                }
                html_parts.push(format!(
                    "<li>{}</li>",
                    format_inline_html(item, line.bold, line.italic, &line.color)
                ));
                block_count += 1;
                continue;
            }

            close_list(&mut active_list, &mut html_parts);
            let same_para = para_meta.as_ref().map_or(false, |(prev_y, prev_left, b, it, col)| {
                let drop = *prev_y - line.origin_y;
                drop >= line.font_size * 0.8
                    && drop <= line.font_size * 1.9
                    && (*prev_left - line.left).abs() <= line.font_size * 2.5
                    && *b == line.bold
                    && *it == line.italic
                    && *col == line.color
            });

            if !same_para {
                flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
            }
            append_reflowed_text(&mut para_buf, &line.text);
            para_meta = Some((line.origin_y, line.left, line.bold, line.italic, line.color));
        }

        flush_para(&mut para_buf, &mut para_meta, &mut html_parts, &mut block_count);
        close_list(&mut active_list, &mut html_parts);
        for fig in fig_iter {
            html_parts.push(format!(r#"<p><img src="{}" alt="PDF figure" /></p>"#, fig.data_url));
            block_count += 1;
        }
    }

    if html_parts.is_empty() {
        html_parts.push(
            "<p>No selectable text was found in this PDF. Run OCR Text first if this is a scanned document.</p>"
                .to_string(),
        );
    }

    (html_parts.join("\n"), block_count)
}

#[cfg(test)]
mod tests {
    use crate::pdfium_engine::bind_pdfium;
    use crate::pdfium_to_docs::convert_pdf_bytes_to_html;
    use pdfium_render::prelude::*;

    fn make_structured_pdf() -> Vec<u8> {
        let pdfium = bind_pdfium(None).expect("bind pdfium");
        let mut doc = pdfium.create_new_pdf().expect("new pdf");
        let font = doc.fonts_mut().helvetica();
        {
            let mut page = doc
                .pages_mut()
                .create_page_at_end(PdfPagePaperSize::a4())
                .expect("page");
            let objs = page.objects_mut();
            let _ = objs.create_text_object(PdfPoints::new(72.0), PdfPoints::new(760.0), "Physics Notes", font, PdfPoints::new(22.0));
            let _ = objs.create_text_object(PdfPoints::new(72.0), PdfPoints::new(720.0), "Uniform circular motion occurs when an object", font, PdfPoints::new(11.0));
            let _ = objs.create_text_object(PdfPoints::new(72.0), PdfPoints::new(704.0), "travels around a circle at constant speed.", font, PdfPoints::new(11.0));
            let _ = objs.create_text_object(PdfPoints::new(72.0), PdfPoints::new(668.0), "- Centripetal acceleration points inward", font, PdfPoints::new(11.0));
            let _ = objs.create_text_object(PdfPoints::new(72.0), PdfPoints::new(652.0), "- Tangential speed stays constant", font, PdfPoints::new(11.0));
            page.regenerate_content().expect("regen");
        }
        doc.save_to_bytes().expect("save")
    }

    #[test]
    fn converts_pdf_headings_paragraphs_and_lists_into_clean_html() {
        let bytes = make_structured_pdf();
        let out = convert_pdf_bytes_to_html(None, &bytes).expect("convert");
        assert!(out.html.contains("<h1>Physics Notes</h1>"), "got: {}", out.html);
        assert!(
            out.html.contains("<p>Uniform circular motion occurs when an object travels around a circle at constant speed.</p>"),
            "got: {}",
            out.html
        );
        assert!(out.html.contains("<ul>"), "got: {}", out.html);
        assert!(out.html.contains("<li>Centripetal acceleration points inward</li>"), "got: {}", out.html);
    }

    #[test]
    fn order_page_lines_is_strictly_transitive_on_dense_superscripts() {
        use crate::pdfium_to_docs::{order_page_lines, DocLine};
        let make = |oy: f32, left: f32, top: f32| DocLine {
            left,
            right: left + 40.0,
            top,
            bottom: top - 10.0,
            origin_y: oy,
            font_size: 10.0,
            bold: false,
            italic: false,
            color: "#141416".to_string(),
            text: "x".to_string(),
        };
        let lines = vec![
            make(100.0, 300.0, 112.0),
            make(97.0, 200.0, 109.0),
            make(94.0, 100.0, 106.0),
            make(91.0, 50.0, 103.0),
            make(97.0, 400.0, 115.0),
            make(100.0, 10.0, 111.0),
            make(94.0, 250.0, 108.0),
        ];
        let ordered = order_page_lines(lines, 0.0, 600.0);
        assert_eq!(ordered.len(), 7);
    }
}
