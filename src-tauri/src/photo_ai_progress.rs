use crate::engine_paths::{clean_native_path, clean_temp_dir};
use serde::Serialize;
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[derive(Debug, Clone, Serialize)]
pub struct PhotoAiJobProgressEvent {
    pub kind: String,
    pub stage: String,
    pub percent: f64,
    pub detail: String,
    #[serde(rename = "gpuName")]
    pub gpu_name: Option<String>,
}

#[derive(Default)]
pub struct PhotoAiJobState {
    cancel: Mutex<Option<Arc<AtomicBool>>>,
}

impl PhotoAiJobState {
    pub fn begin(&self) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut guard) = self.cancel.lock() {
            if let Some(prev) = guard.replace(Arc::clone(&flag)) {
                prev.store(true, Ordering::SeqCst);
            }
        }
        flag
    }

    pub fn cancel(&self) {
        if let Ok(guard) = self.cancel.lock() {
            if let Some(flag) = guard.as_ref() {
                flag.store(true, Ordering::SeqCst);
            }
        }
    }

    pub fn finish(&self, flag: &Arc<AtomicBool>) {
        if let Ok(mut guard) = self.cancel.lock() {
            if let Some(current) = guard.as_ref() {
                if Arc::ptr_eq(current, flag) {
                    *guard = None;
                }
            }
        }
    }
}

pub fn emit_job_progress(
    app: Option<&AppHandle>,
    kind: &str,
    stage: &str,
    percent: f64,
    detail: impl Into<String>,
    gpu_name: Option<String>,
) {
    let Some(handle) = app else {
        return;
    };
    let clamped = (percent.clamp(0.0, 100.0) * 10.0).round() / 10.0;
    let _ = handle.emit(
        "photo-ai-job-progress",
        PhotoAiJobProgressEvent {
            kind: kind.to_string(),
            stage: stage.to_string(),
            percent: clamped,
            detail: detail.into(),
            gpu_name,
        },
    );
}

static PREFERRED_GPU: OnceLock<Option<(i32, String)>> = OnceLock::new();

pub fn score_gpu_name(name: &str) -> i32 {
    let lower = name.to_lowercase();
    if lower.contains("llvmpipe")
        || lower.contains("lavapipe")
        || lower.contains("swiftshader")
        || lower.contains("microsoft basic")
        || lower.contains("software")
    {
        return -100;
    }
    if lower.contains("nvidia")
        || lower.contains("geforce")
        || lower.contains("rtx")
        || lower.contains("gtx")
        || lower.contains("quadro")
        || lower.contains("radeon rx")
        || lower.contains("radeon pro")
        || lower.contains("arc")
        || lower.contains("apple")
    {
        return 100;
    }
    if lower.contains("amd") || lower.contains("radeon") {
        return 55;
    }
    if lower.contains("intel") || lower.contains("uhd") || lower.contains("iris") {
        return 20;
    }
    40
}

pub fn parse_best_gpu_from_stderr(stderr: &str) -> Option<(i32, String)> {
    let mut best: Option<(i32, i32, String)> = None; // (score, id, name)
    for raw_line in stderr.lines() {
        let line = raw_line.trim();
        if !line.starts_with('[') {
            continue;
        }
        let Some(end_bracket) = line.find(']') else {
            continue;
        };
        let inside = &line[1..end_bracket];
        let mut parts = inside.splitn(2, ' ');
        let Ok(id) = parts.next().unwrap_or("").trim().parse::<i32>() else {
            continue;
        };
        let name = parts.next().unwrap_or("").trim().to_string();
        if name.is_empty() {
            continue;
        }
        let score = score_gpu_name(&name);
        if best
            .as_ref()
            .map(|(best_score, _, _)| score > *best_score)
            .unwrap_or(true)
        {
            best = Some((score, id, name));
        }
    }
    best.and_then(|(score, id, name)| if score > -50 { Some((id, name)) } else { None })
}

/// Filters verbose Vulkan device capability lines and translates native upscaler failures into plain language.
pub fn format_upscaler_error(engine_name: &str, stderr: &str) -> String {
    let lower = stderr.to_ascii_lowercase();
    if lower.contains("vkcreateinstance")
        || lower.contains("failed to create gpu instance")
        || lower.contains("no vulkan")
        || lower.contains("invalid gpu device")
    {
        return format!(
            "{} needs a Vulkan-compatible graphics card. Try switching to Anime (Waifu2x) or updating your graphics drivers.",
            engine_name
        );
    }
    if lower.contains("out of memory")
        || lower.contains("vk_error_out_of_device_memory")
        || lower.contains("vk_error_device_lost")
        || lower.contains("vkallocatememory")
        || lower.contains("vkqueuesubmit failed")
    {
        return format!(
            "Your graphics card ran out of memory during {} upscale. Try 2× upscale or a smaller image.",
            engine_name
        );
    }
    if lower.contains("_wfopen")
        || lower.contains("fopen")
        || lower.contains("load_param")
        || lower.contains("load_model")
    {
        return format!(
            "Could not open the {} AI model files. Try reinstalling Solstice.",
            engine_name
        );
    }

    let meaningful: Vec<&str> = stderr
        .lines()
        .map(str::trim)
        .filter(|l| {
            !l.is_empty()
                && !(l.starts_with('[')
                    && (l.contains("queueC=")
                        || l.contains("bugsbn1=")
                        || l.contains("fp16-")
                        || l.contains("subgroup=")))
                && !l.ends_with('%')
                && !l.ends_with("done")
        })
        .collect();

    if meaningful.is_empty() {
        format!(
            "{} could not finish upscaling this image. Try switching to Anime (Waifu2x) or using 2×.",
            engine_name
        )
    } else {
        let joined = meaningful.into_iter().take(2).collect::<Vec<_>>().join(" · ");
        format!("{} failed: {}", engine_name, joined)
    }
}

/// Probes available Vulkan GPUs once per session so multi-GPU laptops automatically use RTX/Radeon over integrated Intel.
pub fn detect_preferred_gpu(
    waifu_bin: &Path,
    waifu_dir: &Path,
    waifu_models: &Path,
    esrgan_bin: &Path,
    esrgan_dir: &Path,
    esrgan_models: &Path,
) -> Option<(i32, String)> {
    PREFERRED_GPU
        .get_or_init(|| {
            let tmp = clean_temp_dir().join(format!("solstice_gpu_probe_{}", std::process::id()));
            let _ = std::fs::create_dir_all(&tmp);
            let in_png = tmp.join("p.png");
            let out_png = tmp.join("o.png");
            let tiny = image::RgbaImage::from_pixel(16, 16, image::Rgba([128, 128, 128, 255]));
            let mut res = None;

            if tiny.save(&in_png).is_ok() {
                if waifu_bin.is_file() && waifu_models.is_dir() {
                    let bin = clean_native_path(waifu_bin.to_path_buf());
                    let cwd = clean_native_path(waifu_dir.to_path_buf());
                    let mdir = clean_native_path(waifu_models.to_path_buf());
                    let mut cmd = Command::new(&bin);
                    cmd.current_dir(&cwd)
                        .args([
                            "-i",
                            &in_png.to_string_lossy(),
                            "-o",
                            &out_png.to_string_lossy(),
                            "-s",
                            "1",
                            "-n",
                            "0",
                            "-m",
                            &mdir.to_string_lossy(),
                            "-v",
                        ])
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::piped());
                    #[cfg(windows)]
                    {
                        cmd.creation_flags(0x0800_0000);
                    }
                    res = cmd
                        .output()
                        .ok()
                        .and_then(|o| parse_best_gpu_from_stderr(&String::from_utf8_lossy(&o.stderr)));
                }

                if res.is_none() && esrgan_bin.is_file() && esrgan_models.is_dir() {
                    let bin = clean_native_path(esrgan_bin.to_path_buf());
                    let cwd = clean_native_path(esrgan_dir.to_path_buf());
                    let mdir = clean_native_path(esrgan_models.to_path_buf());
                    let mut cmd = Command::new(&bin);
                    cmd.current_dir(&cwd)
                        .args([
                            "-i",
                            &in_png.to_string_lossy(),
                            "-o",
                            &out_png.to_string_lossy(),
                            "-s",
                            "4",
                            "-m",
                            &mdir.to_string_lossy(),
                            "-n",
                            "realesrgan-x4plus",
                            "-v",
                        ])
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::piped());
                    #[cfg(windows)]
                    {
                        cmd.creation_flags(0x0800_0000);
                    }
                    res = cmd
                        .output()
                        .ok()
                        .and_then(|o| parse_best_gpu_from_stderr(&String::from_utf8_lossy(&o.stderr)));
                }
            }

            let _ = std::fs::remove_dir_all(&tmp);
            res
        })
        .clone()
}

/// Spawns a CLI binary hidden (Windows-safe), streams stderr lines in real time, and kills it immediately on cancel.
pub fn run_streaming_command<F>(
    bin: &Path,
    cwd: &Path,
    args: &[String],
    cancel_flag: &Arc<AtomicBool>,
    mut on_stderr_line: F,
) -> Result<(bool, String), String>
where
    F: FnMut(&str) + Send + 'static,
{
    let clean_bin = clean_native_path(bin.to_path_buf());
    let clean_cwd = clean_native_path(cwd.to_path_buf());
    let mut cmd = Command::new(&clean_bin);
    cmd.current_dir(&clean_cwd)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        cmd.creation_flags(0x0800_0000);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start AI upscaler engine: {}", e))?;

    let stderr_pipe = child
        .stderr
        .take()
        .ok_or_else(|| "Unable to capture upscaler progress stream".to_string())?;

    let stderr_acc = Arc::new(Mutex::new(String::new()));
    let stderr_acc_clone = Arc::clone(&stderr_acc);

    let reader_handle = std::thread::spawn(move || {
        let mut reader = stderr_pipe;
        let mut buf = [0u8; 512];
        let mut line_buf = String::new();
        while let Ok(n) = reader.read(&mut buf) {
            if n == 0 {
                break;
            }
            let chunk = String::from_utf8_lossy(&buf[..n]);
            for ch in chunk.chars() {
                if ch == '\n' || ch == '\r' {
                    let trimmed = line_buf.trim();
                    if !trimmed.is_empty() {
                        on_stderr_line(trimmed);
                        if let Ok(mut acc) = stderr_acc_clone.lock() {
                            if acc.len() < 4096 {
                                acc.push_str(trimmed);
                                acc.push('\n');
                            }
                        }
                    }
                    line_buf.clear();
                } else {
                    line_buf.push(ch);
                }
            }
        }
        let trimmed = line_buf.trim();
        if !trimmed.is_empty() {
            on_stderr_line(trimmed);
            if let Ok(mut acc) = stderr_acc_clone.lock() {
                if acc.len() < 4096 {
                    acc.push_str(trimmed);
                    acc.push('\n');
                }
            }
        }
    });

    let started = Instant::now();
    loop {
        if cancel_flag.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            let _ = reader_handle.join();
            return Err("Canceled.".to_string());
        }
        match child.try_wait() {
            Ok(Some(status)) => {
                let _ = reader_handle.join();
                let captured = stderr_acc.lock().map(|s| s.clone()).unwrap_or_default();
                return Ok((status.success(), captured));
            }
            Ok(None) => {
                if started.elapsed() > Duration::from_secs(900) {
                    let _ = child.kill();
                    let _ = child.wait();
                    let _ = reader_handle.join();
                    return Err("AI upscale timed out.".to_string());
                }
                std::thread::sleep(Duration::from_millis(60));
            }
            Err(e) => {
                let _ = child.kill();
                let _ = reader_handle.join();
                return Err(format!("Failed waiting for AI upscaler: {}", e));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prefers_discrete_nvidia_over_intel_integrated_gpu() {
        let sample = "\
[0 Intel(R) UHD Graphics (CML GT2)]  queueC=0[1]
[1 NVIDIA GeForce RTX 3060 Laptop GPU]  queueC=2[8]
";
        let picked = parse_best_gpu_from_stderr(sample).unwrap();
        assert_eq!(picked.0, 1);
        assert!(picked.1.contains("RTX 3060"));
    }

    #[test]
    fn ignores_software_renderers_when_hardware_gpu_present() {
        let sample = "\
[0 llvmpipe (LLVM 17.0.6, 256 bits)]  queueC=0[1]
[1 AMD Radeon RX 7800 XT]  queueC=1[4]
";
        let picked = parse_best_gpu_from_stderr(sample).unwrap();
        assert_eq!(picked.0, 1);
    }
}
