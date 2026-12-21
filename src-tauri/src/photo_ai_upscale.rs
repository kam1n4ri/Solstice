use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView, ImageEncoder, RgbaImage};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::AppHandle;

use crate::engine_paths::{clean_temp_dir, resolve_bundled_resource_or_dev};
use crate::photo_ai_progress::{
    detect_preferred_gpu, emit_job_progress, format_upscaler_error, run_streaming_command,
};
use crate::photo_ai_upscale_tiles::{
    run_realesrgan_tiled, run_waifu2x_tiled, REALESRGAN_TILE_CORE, WAIFU_TILE_CORE,
};
use crate::photo_engine::atomic_write_bytes;
use crate::photo_types::PhotoAssetInfo;

const MAX_OUTPUT_EDGE: u32 = 16_384;
const MAX_OUTPUT_PIXELS: u64 = 120_000_000;

pub struct TempJobDir {
    pub path: PathBuf,
}

impl TempJobDir {
    pub fn new(prefix: &str) -> Result<Self, String> {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let path = clean_temp_dir().join(format!(
            "solstice_{}_{}_{}",
            prefix,
            std::process::id(),
            nanos
        ));
        fs::create_dir_all(&path).map_err(|e| format!("Failed to create temp folder: {}", e))?;
        Ok(Self { path })
    }
}

impl Drop for TempJobDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.path);
    }
}

fn exe_name(base: &str) -> String {
    if cfg!(windows) {
        format!("{}.exe", base)
    } else {
        base.to_string()
    }
}

pub fn resolve_engine_dir(app: Option<&AppHandle>, engine_folder: &str, check_rel: &Path) -> PathBuf {
    let rel = Path::new("engines").join(engine_folder);
    resolve_bundled_resource_or_dev(app, &rel, Some(check_rel))
}

pub fn resolve_waifu2x_dir(app: Option<&AppHandle>) -> PathBuf {
    let check = Path::new("bin").join(exe_name("waifu2x-ncnn-vulkan"));
    resolve_engine_dir(app, "waifu2x", &check)
}

pub fn resolve_realesrgan_dir(app: Option<&AppHandle>) -> PathBuf {
    let check = Path::new("bin").join(exe_name("realesrgan-ncnn-vulkan"));
    resolve_engine_dir(app, "realesrgan", &check)
}

pub fn is_waifu2x_ready(app: Option<&AppHandle>) -> bool {
    let dir = resolve_waifu2x_dir(app);
    dir.join("bin").join(exe_name("waifu2x-ncnn-vulkan")).is_file()
        && dir.join("models-cunet").is_dir()
}

pub fn is_realesrgan_ready(app: Option<&AppHandle>) -> bool {
    let dir = resolve_realesrgan_dir(app);
    dir.join("bin")
        .join(exe_name("realesrgan-ncnn-vulkan"))
        .is_file()
        && dir.join("models").join("realesrgan-x4plus.bin").is_file()
}

pub fn generate_ai_asset_id(prefix: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("asset_{}_{:x}_{}", prefix, nanos, std::process::id())
}

pub fn save_rgba_as_new_asset(
    assets_dir: &Path,
    rgba: &RgbaImage,
    prefix: &str,
    label: &str,
) -> Result<PhotoAssetInfo, String> {
    let (width, height) = rgba.dimensions();
    let asset_id = generate_ai_asset_id(prefix);
    let mut buf = Vec::new();
    let encoder =
        PngEncoder::new_with_quality(&mut buf, CompressionType::Fast, PngFilter::Adaptive);
    encoder
        .write_image(rgba.as_raw(), width, height, image::ExtendedColorType::Rgba8)
        .map_err(|e| format!("Failed to encode lossless PNG asset: {}", e))?;

    let dest = assets_dir.join(format!("{}.png", asset_id));
    atomic_write_bytes(&dest, &buf)?;

    Ok(PhotoAssetInfo {
        asset_id,
        width,
        height,
        mime: "image/png".to_string(),
        byte_size: buf.len() as u64,
        file_name: format!("{}.png", label),
    })
}

fn validate_upscale_dimensions(
    engine: &str,
    width: u32,
    height: u32,
    scale: u32,
) -> Result<(u32, u32), String> {
    if width == 0 || height == 0 {
        return Err("Source image has invalid dimensions.".to_string());
    }
    let valid_scale = if engine.starts_with("waifu2x") {
        scale == 1 || scale == 2 || scale == 4
    } else {
        scale == 2 || scale == 4
    };
    if !valid_scale {
        return Err("Unsupported upscale factor for this engine.".to_string());
    }
    let out_w = width.saturating_mul(scale);
    let out_h = height.saturating_mul(scale);
    let pixels = (out_w as u64).saturating_mul(out_h as u64);
    if out_w > MAX_OUTPUT_EDGE || out_h > MAX_OUTPUT_EDGE || pixels > MAX_OUTPUT_PIXELS {
        return Err(format!(
            "Upscaling {}×{} by {}× exceeds the {}px safe memory limit. Try 2× or 1× Denoise instead.",
            width, height, scale, MAX_OUTPUT_EDGE
        ));
    }
    Ok((out_w, out_h))
}

/// Runs bundled Waifu2x or Real-ESRGAN with automatic discrete GPU selection, custom progress callback, and cancel support.
pub fn run_upscale_image_with_progress<F>(
    app: Option<&AppHandle>,
    source: &DynamicImage,
    engine: &str,
    scale: u32,
    denoise: i32,
    cancel_flag: &Arc<AtomicBool>,
    on_progress: F,
) -> Result<RgbaImage, String>
where
    F: Fn(&str, f64, &str, Option<String>) + Send + Sync + 'static,
{
    let progress = Arc::new(on_progress);
    let (src_w, src_h) = source.dimensions();
    let (target_w, target_h) = validate_upscale_dimensions(engine, src_w, src_h, scale)?;

    let waifu_dir = resolve_waifu2x_dir(app);
    let waifu_bin = waifu_dir.join("bin").join(exe_name("waifu2x-ncnn-vulkan"));
    let esrgan_dir = resolve_realesrgan_dir(app);
    let esrgan_bin = esrgan_dir.join("bin").join(exe_name("realesrgan-ncnn-vulkan"));
    let gpu = detect_preferred_gpu(
        &waifu_bin,
        &waifu_dir,
        &waifu_dir.join("models-cunet"),
        &esrgan_bin,
        &esrgan_dir,
        &esrgan_dir.join("models"),
    );
    let gpu_name = gpu.as_ref().map(|(_, n)| n.clone());

    progress("preparing", 5.0, "Preparing image for AI upscaling...", gpu_name.clone());
    let rgba = source.to_rgba8();

    if engine == "waifu2x" || engine == "waifu2x-photo" {
        if !waifu_bin.is_file() {
            return Err("Waifu2x engine is missing. Run `npm run setup:engines` if developing locally.".to_string());
        }
        let model_folder =
            if engine == "waifu2x-photo" && waifu_dir.join("models-upconv_7_photo").is_dir() {
                waifu_dir.join("models-upconv_7_photo")
            } else {
                waifu_dir.join("models-cunet")
            };
        let clamped_noise = denoise.clamp(-1, 3);

        if src_w > WAIFU_TILE_CORE || src_h > WAIFU_TILE_CORE {
            return run_waifu2x_tiled(
                &rgba,
                &waifu_bin,
                &waifu_dir,
                &model_folder,
                scale,
                clamped_noise,
                gpu,
                cancel_flag,
                progress,
            );
        }

        let job = TempJobDir::new("upscale")?;
        let input_png = job.path.join("input.png");
        let output_png = job.path.join("output.png");
        rgba.save_with_format(&input_png, image::ImageFormat::Png)
            .map_err(|e| format!("Failed to stage input image: {}", e))?;

        progress(
            "processing",
            35.0,
            if scale == 1 { "Denoising with Waifu2x..." } else { "Upscaling with Waifu2x..." },
            gpu_name.clone(),
        );

        let mut args = vec![
            "-i".to_string(),
            input_png.to_string_lossy().to_string(),
            "-o".to_string(),
            output_png.to_string_lossy().to_string(),
            "-n".to_string(),
            clamped_noise.to_string(),
            "-s".to_string(),
            scale.to_string(),
            "-m".to_string(),
            model_folder.to_string_lossy().to_string(),
            "-f".to_string(),
            "png".to_string(),
        ];
        if let Some((gpu_id, _)) = gpu.as_ref() {
            args.push("-g".to_string());
            args.push(gpu_id.to_string());
        }

        let (mut ok, mut stderr) =
            run_streaming_command(&waifu_bin, &waifu_dir, &args, cancel_flag, |_| {})?;
        if (!ok || !output_png.is_file()) && !cancel_flag.load(Ordering::SeqCst) {
            let mut cpu_args: Vec<String> = args.into_iter().take_while(|a| a != "-g").collect();
            cpu_args.push("-g".to_string());
            cpu_args.push("-1".to_string());
            let res =
                run_streaming_command(&waifu_bin, &waifu_dir, &cpu_args, cancel_flag, |_| {})?;
            ok = res.0;
            stderr = res.1;
        }
        if !ok || !output_png.is_file() {
            return Err(format_upscaler_error("Waifu2x", &stderr));
        }
        let upscaled = image::open(&output_png)
            .map_err(|e| format!("Failed to decode upscaled output: {}", e))?;
        return Ok(upscaled.to_rgba8());
    }

    if engine == "realesrgan" || engine == "realesrgan-anime" {
        if !esrgan_bin.is_file() {
            return Err("Real-ESRGAN engine is missing. Run `npm run setup:engines` if developing locally.".to_string());
        }
        let models_dir = esrgan_dir.join("models");
        let model_name = if engine == "realesrgan-anime" {
            "realesrgan-x4plus-anime"
        } else {
            "realesrgan-x4plus"
        };

        if src_w > REALESRGAN_TILE_CORE || src_h > REALESRGAN_TILE_CORE {
            return run_realesrgan_tiled(
                &rgba,
                &esrgan_bin,
                &esrgan_dir,
                &models_dir,
                model_name,
                scale,
                gpu,
                cancel_flag,
                progress,
            );
        }

        let job = TempJobDir::new("upscale")?;
        let input_png = job.path.join("input.png");
        let output_png = job.path.join("output.png");
        rgba.save_with_format(&input_png, image::ImageFormat::Png)
            .map_err(|e| format!("Failed to stage input image: {}", e))?;

        let build_args = |tile_flag: Option<&str>, gpu_id_opt: Option<i32>| -> Vec<String> {
            let mut args = vec![
                "-i".to_string(),
                input_png.to_string_lossy().to_string(),
                "-o".to_string(),
                output_png.to_string_lossy().to_string(),
                "-s".to_string(),
                "4".to_string(),
                "-m".to_string(),
                models_dir.to_string_lossy().to_string(),
                "-n".to_string(),
                model_name.to_string(),
                "-f".to_string(),
                "png".to_string(),
                "-v".to_string(),
            ];
            if let Some(t) = tile_flag {
                args.push("-t".to_string());
                args.push(t.to_string());
            }
            if let Some(id) = gpu_id_opt {
                args.push("-g".to_string());
                args.push(id.to_string());
            }
            args
        };

        let preferred_id = gpu.as_ref().map(|(id, _)| *id);
        let attempts: Vec<(Option<&str>, Option<i32>)> = if preferred_id.is_some() {
            vec![(None, preferred_id), (Some("200"), preferred_id), (Some("200"), None)]
        } else {
            vec![(None, None), (Some("200"), None)]
        };

        let mut ok = false;
        let mut last_stderr = String::new();
        for (attempt_idx, (tile_flag, gpu_opt)) in attempts.into_iter().enumerate() {
            if cancel_flag.load(Ordering::SeqCst) {
                return Err("Canceled.".to_string());
            }
            if attempt_idx > 0 {
                let _ = fs::remove_file(&output_png);
            }
            let args = build_args(tile_flag, gpu_opt);
            let progress_cb = Arc::clone(&progress);
            let gpu_cb = if gpu_opt.is_some() { gpu_name.clone() } else { None };
            let (run_ok, stderr) =
                run_streaming_command(&esrgan_bin, &esrgan_dir, &args, cancel_flag, move |line| {
                    if let Some(pct_str) = line.strip_suffix('%') {
                        if let Ok(raw_pct) = pct_str.trim().parse::<f64>() {
                            let mapped = 10.0 + (raw_pct.clamp(0.0, 100.0) / 100.0) * 80.0;
                            progress_cb("processing", mapped, "Upscaling with Real-ESRGAN...", gpu_cb.clone());
                        }
                    }
                })?;
            ok = run_ok && output_png.is_file();
            last_stderr = stderr;
            if ok {
                break;
            }
        }

        if !ok {
            return Err(format_upscaler_error("Real-ESRGAN", &last_stderr));
        }

        progress("finalizing", 93.0, "Finalizing crisp high-resolution output...", gpu_name);
        let upscaled = image::open(&output_png)
            .map_err(|e| format!("Failed to decode upscaled output: {}", e))?;
        let (got_w, got_h) = upscaled.dimensions();
        return if got_w != target_w || got_h != target_h {
            Ok(upscaled.resize_exact(target_w, target_h, FilterType::Lanczos3).to_rgba8())
        } else {
            Ok(upscaled.to_rgba8())
        };
    }

    Err(format!("Unknown upscale engine: {}", engine))
}

/// Runs bundled Waifu2x or Real-ESRGAN with automatic discrete GPU selection, live progress, and cancel support.
pub fn run_upscale_image(
    app: Option<&AppHandle>,
    source: &DynamicImage,
    engine: &str,
    scale: u32,
    denoise: i32,
    cancel_flag: &Arc<AtomicBool>,
) -> Result<RgbaImage, String> {
    let app_clone = app.cloned();
    run_upscale_image_with_progress(
        app,
        source,
        engine,
        scale,
        denoise,
        cancel_flag,
        move |stage, pct, detail, gpu_name| {
            emit_job_progress(app_clone.as_ref(), "upscale", stage, pct, detail, gpu_name);
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_upscale_bounds_safely() {
        assert_eq!(validate_upscale_dimensions("waifu2x", 800, 600, 1).unwrap(), (800, 600));
        assert_eq!(validate_upscale_dimensions("realesrgan", 800, 600, 2).unwrap(), (1600, 1200));
        assert_eq!(validate_upscale_dimensions("realesrgan", 800, 600, 4).unwrap(), (3200, 2400));
        assert!(validate_upscale_dimensions("realesrgan", 800, 600, 1).is_err());
        assert!(validate_upscale_dimensions("waifu2x", 0, 600, 2).is_err());
        assert!(validate_upscale_dimensions("waifu2x", 6000, 6000, 4).is_err());
    }

    #[test]
    fn formats_upscaler_errors_cleanly() {
        let win_stderr = "\
[0 Intel(R) UHD Graphics] queueC=0[1] queueG=0[1] queueT=0[1]
[1 NVIDIA GeForce RTX 4050 Laptop GPU] bugsbn1=0 bugbilz=255
_wfopen C:\\Users\\foo\\models/realesrgan-x4plus.param failed
";
        let msg = format_upscaler_error("Real-ESRGAN", win_stderr);
        assert!(msg.contains("model files"));
        assert!(!msg.contains("queueC="));

        let oom = "[0 GPU] queueC=0[1]\nvkQueueSubmit failed -4\n";
        let oom_msg = format_upscaler_error("Real-ESRGAN", oom);
        assert!(oom_msg.contains("out of memory"));
    }

    #[test]
    fn bundled_waifu2x_and_realesrgan_upscale_live_image() {
        assert!(is_waifu2x_ready(None), "Bundled Waifu2x binary/models missing");
        assert!(is_realesrgan_ready(None), "Bundled Real-ESRGAN binary/models missing");

        let mut sample = RgbaImage::new(32, 24);
        for (x, y, px) in sample.enumerate_pixels_mut() {
            *px = image::Rgba([(x * 7) as u8, (y * 9) as u8, 180, if x < 4 { 0 } else { 255 }]);
        }
        let dyn_img = DynamicImage::ImageRgba8(sample.clone());
        let cancel = Arc::new(AtomicBool::new(false));

        let w1 = run_upscale_image(None, &dyn_img, "waifu2x", 1, 1, &cancel)
            .expect("Waifu2x live 1x denoise failed");
        assert_eq!(w1.dimensions(), (32, 24));

        let w_out = run_upscale_image(None, &dyn_img, "waifu2x", 2, 1, &cancel)
            .expect("Waifu2x live 2x upscale failed");
        assert_eq!(w_out.dimensions(), (64, 48));

        let r_out = run_upscale_image(None, &dyn_img, "realesrgan", 2, 0, &cancel)
            .expect("Real-ESRGAN live 2x upscale failed");
        assert_eq!(r_out.dimensions(), (64, 48));

        // Verify tiled Real-ESRGAN path directly as well
        let dir = resolve_realesrgan_dir(None);
        let bin = dir.join("bin").join(exe_name("realesrgan-ncnn-vulkan"));
        let tiled = run_realesrgan_tiled(
            &sample,
            &bin,
            &dir,
            &dir.join("models"),
            "realesrgan-x4plus",
            2,
            None,
            &cancel,
            Arc::new(|_: &str, _: f64, _: &str, _: Option<String>| {}),
        )
        .expect("Real-ESRGAN tiled 2x upscale failed");
        assert_eq!(tiled.dimensions(), (64, 48));
    }
}
