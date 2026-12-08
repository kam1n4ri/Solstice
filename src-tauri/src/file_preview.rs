use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePreviewResponse {
    pub success: bool,
    pub kind: String,
    pub format: Option<String>,
    pub text_title: Option<String>,
    pub text_lines: Option<Vec<String>>,
    pub image_data_url: Option<String>,
    pub whiteboard_json: Option<String>,
    pub error: Option<String>,
}

impl FilePreviewResponse {
    fn ok(kind: &str, format: String) -> Self {
        Self {
            success: true,
            kind: kind.to_string(),
            format: Some(format),
            text_title: None,
            text_lines: None,
            image_data_url: None,
            whiteboard_json: None,
            error: None,
        }
    }

    fn err(msg: impl Into<String>) -> Self {
        Self {
            success: false,
            kind: "unknown".to_string(),
            format: None,
            text_title: None,
            text_lines: None,
            image_data_url: None,
            whiteboard_json: None,
            error: Some(msg.into()),
        }
    }
}

fn is_allowed_workspace_path(app: &AppHandle, path: &Path) -> Option<PathBuf> {
    let canon_target = path.canonicalize().ok()?;
    let allowed_dirs = [
        crate::pdf_engine::get_solstice_pdf_dir(app),
        crate::docs_engine::get_solstice_docs_dir(app),
        crate::whiteboard_engine::get_solstice_whiteboards_dir(app),
        crate::photo_engine::get_solstice_photos_dir(app),
    ];
    let allowed = allowed_dirs.iter().any(|dir| {
        let canon_dir = dir.canonicalize().unwrap_or_else(|_| dir.clone());
        canon_target.starts_with(&canon_dir)
    });
    allowed.then_some(canon_target)
}

fn read_text_prefix(path: &Path, max_bytes: usize) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; max_bytes];
    let n = file.read(&mut buf).map_err(|e| e.to_string())?;
    buf.truncate(n);
    Ok(String::from_utf8_lossy(&buf).into_owned())
}

fn strip_tag_block(input: &str, tag: &str) -> String {
    let lower = input.to_lowercase();
    let open_pat = format!("<{}", tag);
    let close_pat = format!("</{}>", tag);
    let mut out = String::with_capacity(input.len());
    let mut cursor = 0;

    while let Some(rel_start) = lower[cursor..].find(&open_pat) {
        let start = cursor + rel_start;
        out.push_str(&input[cursor..start]);
        cursor = lower[start..]
            .find(&close_pat)
            .map(|rel_end| start + rel_end + close_pat.len())
            .unwrap_or(input.len());
    }
    if cursor < input.len() {
        out.push_str(&input[cursor..]);
    }
    out
}

pub fn extract_html_preview_lines(raw: &str) -> (Option<String>, Vec<String>) {
    let no_style = strip_tag_block(raw, "style");
    let cleaned = strip_tag_block(&no_style, "script");
    let mut plain = String::with_capacity(cleaned.len());
    let mut in_tag = false;
    let mut tag_buf = String::new();
    const BREAK_TAGS: [&str; 11] = [
        "p", "/p", "br", "div", "/div", "li", "h1", "h2", "h3", "/h", "tr",
    ];

    for ch in cleaned.chars() {
        match ch {
            '<' => {
                in_tag = true;
                tag_buf.clear();
            }
            '>' if in_tag => {
                in_tag = false;
                let t = tag_buf.trim().to_lowercase();
                if BREAK_TAGS.iter().any(|p| t.starts_with(p)) {
                    plain.push('\n');
                }
            }
            _ if in_tag => tag_buf.push(ch),
            _ => plain.push(ch),
        }
    }

    let decoded = plain
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'");

    let lines: Vec<String> = decoded
        .lines()
        .map(|l| l.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|l| !l.is_empty())
        .take(7)
        .collect();

    if lines.is_empty() {
        (None, vec![])
    } else {
        (Some(lines[0].clone()), lines.into_iter().skip(1).take(5).collect())
    }
}

fn extract_plain_preview_lines(raw: &str) -> (Option<String>, Vec<String>) {
    let lines: Vec<String> = raw
        .lines()
        .map(|l| l.trim().trim_start_matches('#').trim().to_string())
        .filter(|l| !l.is_empty())
        .take(7)
        .collect();
    if lines.is_empty() {
        (None, vec![])
    } else {
        (Some(lines[0].clone()), lines.into_iter().skip(1).take(5).collect())
    }
}

fn extract_solphoto_thumb(raw: &str) -> Option<String> {
    let parsed: Value = serde_json::from_str(raw).ok()?;
    parsed
        .get("thumbnailDataUrl")
        .and_then(|t| t.as_str())
        .map(|s| s.to_string())
        .or_else(|| {
            parsed.get("layers")?.as_array()?.iter().find_map(|layer| {
                layer
                    .get("dataUrl")
                    .and_then(|d| d.as_str())
                    .map(|s| s.to_string())
            })
        })
}

#[tauri::command]
pub fn get_file_preview(app: AppHandle, file_path: String) -> FilePreviewResponse {
    let path = PathBuf::from(&file_path);
    if !path.is_file() {
        return FilePreviewResponse::err("File not found");
    }
    let Some(canon_path) = is_allowed_workspace_path(&app, &path) else {
        return FilePreviewResponse::err("Refusing to preview file outside Solstice workspace");
    };

    let ext = canon_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();

    if ext == "pdf" {
        return FilePreviewResponse::ok("pdf", "PDF".to_string());
    }

    if ["html", "htm", "md", "txt", "docx"].contains(&ext.as_str()) {
        if ext == "docx" {
            let mut res = FilePreviewResponse::ok("docs", "DOCX".to_string());
            res.text_lines = Some(vec![]);
            return res;
        }
        return match read_text_prefix(&canon_path, 32_768) {
            Ok(raw) => {
                let (title, lines) = if ext == "html" || ext == "htm" {
                    extract_html_preview_lines(&raw)
                } else {
                    extract_plain_preview_lines(&raw)
                };
                let mut res = FilePreviewResponse::ok("docs", ext.to_uppercase());
                res.text_title = title;
                res.text_lines = Some(lines);
                res
            }
            Err(e) => FilePreviewResponse::err(e),
        };
    }

    if ["excalidraw", "tldr", "solstice"].contains(&ext.as_str()) {
        if fs::metadata(&canon_path).map(|m| m.len()).unwrap_or(0) > 1_048_576 {
            return FilePreviewResponse::err("Whiteboard file too large for quick preview");
        }
        return match fs::read_to_string(&canon_path) {
            Ok(content) => {
                let mut res = FilePreviewResponse::ok("whiteboard", "BOARD".to_string());
                res.whiteboard_json = Some(content);
                res
            }
            Err(e) => FilePreviewResponse::err(e.to_string()),
        };
    }

    if ext == "solphoto" || ext == "json" {
        return match fs::read_to_string(&canon_path) {
            Ok(raw) => {
                let mut res = FilePreviewResponse::ok("photo", "PHOTO".to_string());
                res.image_data_url = extract_solphoto_thumb(&raw);
                res
            }
            Err(e) => FilePreviewResponse::err(e.to_string()),
        };
    }

    if ["png", "jpg", "jpeg", "webp", "svg"].contains(&ext.as_str()) {
        if fs::metadata(&canon_path).map(|m| m.len()).unwrap_or(0) > 8_388_608 {
            return FilePreviewResponse::err("Image too large for quick preview");
        }
        return match crate::photo_engine::read_image_as_data_url(&canon_path) {
            Ok(data_url) => {
                let mut res = FilePreviewResponse::ok("photo", ext.to_uppercase());
                res.image_data_url = Some(data_url);
                res
            }
            Err(e) => FilePreviewResponse::err(e),
        };
    }

    FilePreviewResponse::err("Unsupported preview format")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extract_html_preview_lines_strips_tags_and_styles() {
        let html = "<style>body{color:red}</style><h1>Project Brief</h1><p>First line &amp; goals</p><p>Second item</p>";
        let (title, body) = extract_html_preview_lines(html);
        assert_eq!(title.as_deref(), Some("Project Brief"));
        assert_eq!(body, vec!["First line & goals".to_string(), "Second item".to_string()]);
    }
}
