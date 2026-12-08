use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{path::BaseDirectory, AppHandle, Manager};

static JOB_COUNTER: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CompressionPreset {
    Light,
    Balanced,
    Maximum,
}

impl CompressionPreset {
    pub fn from_str(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "light" => Self::Light,
            "maximum" => Self::Maximum,
            _ => Self::Balanced,
        }
    }
}

pub struct QpdfJobDir {
    path: PathBuf,
}

impl QpdfJobDir {
    pub fn create() -> Result<Self, String> {
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let id = JOB_COUNTER.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!("solstice-qpdf-{}-{}", ts, id));
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create temporary QPDF workspace: {}", e))?;
        Ok(Self { path: dir })
    }

    pub fn file(&self, name: &str) -> PathBuf {
        self.path.join(name)
    }
}

impl Drop for QpdfJobDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.path);
    }
}

fn qpdf_exe_name() -> &'static str {
    if cfg!(windows) {
        "qpdf.exe"
    } else {
        "qpdf"
    }
}

/// Resolves the bundled QPDF executable across release bundles, dev builds, and system PATH.
pub fn resolve_qpdf_binary(app: Option<&AppHandle>) -> Result<PathBuf, String> {
    let exe = qpdf_exe_name();
    let rel = Path::new("engines").join("qpdf").join("bin").join(exe);

    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.exists() {
                return Ok(path);
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.exists() {
                return Ok(nested);
            }
        }
    }

    let dev_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel);
    if dev_path.exists() {
        return Ok(dev_path);
    }

    Ok(PathBuf::from(exe))
}

fn friendly_qpdf_error(stderr: &str, code: Option<i32>) -> String {
    let lower = stderr.to_ascii_lowercase();
    if lower.contains("invalid password") {
        return "Incorrect PDF password. Please check and try again.".to_string();
    }
    if lower.contains("encrypted") && lower.contains("password") {
        return "This PDF is password-protected. Please unlock it first.".to_string();
    }
    if lower.contains("file is damaged") || lower.contains("not a pdf") || lower.contains("eof") {
        return "This PDF file appears damaged or unreadable.".to_string();
    }
    let trimmed = stderr.trim();
    if !trimmed.is_empty() {
        return trimmed
            .lines()
            .next()
            .unwrap_or("PDF engine failed.")
            .to_string();
    }
    format!("PDF engine exited with status {:?}.", code)
}

pub struct QpdfOutput {
    pub stdout: Vec<u8>,
    pub warning: Option<String>,
}

/// Executes QPDF passing arguments over stdin (`@-`) so passwords never appear in process lists.
pub fn run_qpdf(app: Option<&AppHandle>, args: &[String]) -> Result<QpdfOutput, String> {
    let bin = resolve_qpdf_binary(app)?;
    let mut cmd = Command::new(&bin);
    cmd.arg("@-")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    #[cfg(unix)]
    if let Some(lib_dir) = bin.parent().and_then(|p| p.parent()).map(|p| p.join("lib")) {
        if lib_dir.exists() {
            let env_key = if cfg!(target_os = "macos") {
                "DYLD_LIBRARY_PATH"
            } else {
                "LD_LIBRARY_PATH"
            };
            cmd.env(env_key, lib_dir);
        }
    }

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd.spawn().map_err(|e| {
        format!(
            "Unable to start QPDF engine ({}): {}. Run `npm run setup:engines` if developing locally.",
            bin.display(),
            e
        )
    })?;

    if let Some(mut stdin) = child.stdin.take() {
        let joined = args.join("\n");
        stdin
            .write_all(joined.as_bytes())
            .map_err(|e| format!("Failed to pass arguments to QPDF: {}", e))?;
    }

    let output = child
        .wait_with_output()
        .map_err(|e| format!("QPDF execution failed: {}", e))?;

    let code = output.status.code();
    let stderr_str = String::from_utf8_lossy(&output.stderr).trim().to_string();

    // QPDF uses exit code 0 for clean success and exit code 3 for success with non-fatal warnings.
    if matches!(code, Some(0) | Some(3)) {
        let warning = if code == Some(3) && !stderr_str.is_empty() {
            Some(stderr_str)
        } else {
            None
        };
        return Ok(QpdfOutput {
            stdout: output.stdout,
            warning,
        });
    }

    Err(friendly_qpdf_error(&stderr_str, code))
}

fn sanitize_stdin_arg(val: &str) -> Result<String, String> {
    if val.contains('\n') || val.contains('\r') {
        return Err("Passwords cannot contain newline characters.".to_string());
    }
    Ok(val.to_string())
}

pub fn protect_pdf_bytes(
    app: Option<&AppHandle>,
    input_bytes: &[u8],
    user_password: &str,
    owner_password: Option<&str>,
    allow_print: bool,
    allow_copy: bool,
) -> Result<Vec<u8>, String> {
    let user_pw = sanitize_stdin_arg(user_password)?;
    let owner_pw = sanitize_stdin_arg(owner_password.unwrap_or(user_password))?;
    let job = QpdfJobDir::create()?;
    let in_path = job.file("in.pdf");
    let out_path = job.file("out.pdf");
    fs::write(&in_path, input_bytes).map_err(|e| format!("Failed to stage PDF: {}", e))?;

    let args = vec![
        in_path.to_string_lossy().to_string(),
        "--encrypt".to_string(),
        format!("--user-password={}", user_pw),
        format!("--owner-password={}", owner_pw),
        "--bits=256".to_string(),
        format!("--print={}", if allow_print { "full" } else { "none" }),
        format!("--extract={}", if allow_copy { "y" } else { "n" }),
        "--".to_string(),
        out_path.to_string_lossy().to_string(),
    ];

    run_qpdf(app, &args)?;
    fs::read(&out_path).map_err(|e| format!("Failed to read protected PDF: {}", e))
}

pub fn unlock_pdf_bytes(
    app: Option<&AppHandle>,
    input_bytes: &[u8],
    password: Option<&str>,
) -> Result<Vec<u8>, String> {
    let job = QpdfJobDir::create()?;
    let in_path = job.file("in.pdf");
    let out_path = job.file("out.pdf");
    fs::write(&in_path, input_bytes).map_err(|e| format!("Failed to stage PDF: {}", e))?;

    let mut args = vec![in_path.to_string_lossy().to_string()];
    if let Some(pw) = password {
        if !pw.is_empty() {
            args.push(format!("--password={}", sanitize_stdin_arg(pw)?));
        }
    }
    args.push("--decrypt".to_string());
    args.push("--remove-restrictions".to_string());
    args.push(out_path.to_string_lossy().to_string());

    run_qpdf(app, &args)?;
    fs::read(&out_path).map_err(|e| format!("Failed to read unlocked PDF: {}", e))
}

pub fn compress_pdf_bytes(
    app: Option<&AppHandle>,
    input_bytes: &[u8],
    preset: CompressionPreset,
) -> Result<(Vec<u8>, bool), String> {
    let job = QpdfJobDir::create()?;
    let in_path = job.file("in.pdf");
    let out_path = job.file("out.pdf");
    fs::write(&in_path, input_bytes).map_err(|e| format!("Failed to stage PDF: {}", e))?;

    let mut args = vec![
        in_path.to_string_lossy().to_string(),
        "--compress-streams=y".to_string(),
        "--recompress-flate".to_string(),
        "--compression-level=9".to_string(),
        "--object-streams=generate".to_string(),
        "--remove-unreferenced-resources=yes".to_string(),
    ];

    match preset {
        CompressionPreset::Light => {}
        CompressionPreset::Balanced => {
            args.push("--coalesce-contents".to_string());
            args.push("--externalize-inline-images".to_string());
            args.push("--optimize-images".to_string());
            args.push("--jpeg-quality=80".to_string());
        }
        CompressionPreset::Maximum => {
            args.push("--coalesce-contents".to_string());
            args.push("--externalize-inline-images".to_string());
            args.push("--optimize-images".to_string());
            args.push("--jpeg-quality=55".to_string());
            if count_pdf_pages(app, input_bytes).unwrap_or(0) > 0 {
                args.push("--linearize".to_string());
            }
        }
    }

    args.push(out_path.to_string_lossy().to_string());
    run_qpdf(app, &args)?;

    let out_bytes = fs::read(&out_path).map_err(|e| format!("Failed to read compressed PDF: {}", e))?;
    if out_bytes.len() >= input_bytes.len() {
        return Ok((input_bytes.to_vec(), true));
    }
    Ok((out_bytes, false))
}

pub fn normalize_pdf_bytes(app: Option<&AppHandle>, input_bytes: &[u8]) -> Result<Vec<u8>, String> {
    let job = QpdfJobDir::create()?;
    let in_path = job.file("in.pdf");
    let out_path = job.file("out.pdf");
    fs::write(&in_path, input_bytes).map_err(|e| format!("Failed to stage PDF: {}", e))?;

    let args = vec![
        in_path.to_string_lossy().to_string(),
        out_path.to_string_lossy().to_string(),
    ];
    run_qpdf(app, &args)?;
    fs::read(&out_path).map_err(|e| format!("Failed to read normalized PDF: {}", e))
}

pub fn count_pdf_pages(app: Option<&AppHandle>, input_bytes: &[u8]) -> Option<u32> {
    let job = QpdfJobDir::create().ok()?;
    let in_path = job.file("in.pdf");
    fs::write(&in_path, input_bytes).ok()?;
    let args = vec![
        "--show-npages".to_string(),
        in_path.to_string_lossy().to_string(),
    ];
    let res = run_qpdf(app, &args).ok()?;
    String::from_utf8_lossy(&res.stdout).trim().parse::<u32>().ok()
}

#[cfg(test)]
#[path = "qpdf_engine_tests.rs"]
mod tests;
