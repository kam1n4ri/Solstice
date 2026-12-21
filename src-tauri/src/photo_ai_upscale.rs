use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::imageops::FilterType;
use image::{DynamicImage, GenericImage, GenericImageView, ImageEncoder, RgbaImage};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{path::BaseDirectory, AppHandle, Manager};

use crate::photo_ai_progress::{detect_preferred_gpu, emit_job_progress, run_streaming_command};
use crate::photo_engine::atomic_write_bytes;
use crate::photo_types::PhotoAssetInfo;

const MAX_OUTPUT_EDGE: u32 = 16_384;
const MAX_OUTPUT_PIXELS: u64 = 120_000_000;
const WAIFU_TILE_CORE: u32 = 1024;
const WAIFU_TILE_PAD: u32 = 24;

pub struct TempJobDir {
    pub path: PathBuf,
}

impl TempJobDir {
    pub fn new(prefix: &str) -> Result<Self, String> {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let path = std::env::temp_dir().join(format!(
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
    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(&rel, BaseDirectory::Resource) {
            if path.join(check_rel).exists() {
                return path;
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = res_dir.join("resources").join(&rel);
            if nested.join(check_rel).exists() {
                return nested;
            }
        }
    }
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(&rel)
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

struct TileSpec {
    file_name: String,
    dst_x: u32,
    dst_y: u32,
    core_w: u32,
    core_h: u32,
    pad_left: u32,
    pad_top: u32,
}

fn run_waifu2x_tiled<F>(
    rgba: &RgbaImage,
    bin: &Path,
    cwd: &Path,
    model_folder: &Path,
    scale: u32,
    noise: i32,
    gpu: Option<(i32, String)>,
    cancel_flag: &Arc<AtomicBool>,
    on_progress: Arc<F>,
) -> Result<RgbaImage, String>
where
    F: Fn(&str, f64, &str, Option<String>) + Send + Sync + 'static,
{
    let (src_w, src_h) = rgba.dimensions();
    let gpu_name = gpu.as_ref().map(|(_, n)| n.clone());
    let job = TempJobDir::new("waifu_tiles")?;
    let in_dir = job.path.join("in");
    let out_dir = job.path.join("out");
    fs::create_dir_all(&in_dir).map_err(|e| format!("Failed creating tile folder: {}", e))?;
    fs::create_dir_all(&out_dir).map_err(|e| format!("Failed creating tile output folder: {}", e))?;

    let mut tiles = Vec::new();
    let mut y = 0u32;
    let mut idx = 0usize;
    while y < src_h {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        let core_h = WAIFU_TILE_CORE.min(src_h - y);
        let mut x = 0u32;
        while x < src_w {
            let core_w = WAIFU_TILE_CORE.min(src_w - x);
            let pad_left = x.min(WAIFU_TILE_PAD);
            let pad_top = y.min(WAIFU_TILE_PAD);
            let pad_right = (src_w - (x + core_w)).min(WAIFU_TILE_PAD);
            let pad_bottom = (src_h - (y + core_h)).min(WAIFU_TILE_PAD);
            let crop_x = x - pad_left;
            let crop_y = y - pad_top;
            let crop_w = core_w + pad_left + pad_right;
            let crop_h = core_h + pad_top + pad_bottom;

            let file_name = format!("t_{:04}.png", idx);
            let sub = image::imageops::crop_imm(rgba, crop_x, crop_y, crop_w, crop_h).to_image();
            sub.save_with_format(in_dir.join(&file_name), image::ImageFormat::Png)
                .map_err(|e| format!("Failed staging tile {}: {}", idx, e))?;

            tiles.push(TileSpec {
                file_name,
                dst_x: x * scale,
                dst_y: y * scale,
                core_w,
                core_h,
                pad_left,
                pad_top,
            });
            idx += 1;
            x += core_w;
        }
        y += core_h;
    }

    let total_tiles = tiles.len().max(1);
    on_progress(
        "processing",
        10.0,
        &format!("Upscaling 0 / {} tiles...", total_tiles),
        gpu_name.clone(),
    );

    let mut base_args = vec![
        "-i".to_string(),
        in_dir.to_string_lossy().to_string(),
        "-o".to_string(),
        out_dir.to_string_lossy().to_string(),
        "-n".to_string(),
        noise.to_string(),
        "-s".to_string(),
        scale.to_string(),
        "-m".to_string(),
        model_folder.to_string_lossy().to_string(),
        "-f".to_string(),
        "png".to_string(),
        "-v".to_string(),
    ];
    if let Some((gpu_id, _)) = gpu.as_ref() {
        base_args.push("-g".to_string());
        base_args.push(gpu_id.to_string());
    }

    let progress_cb = Arc::clone(&on_progress);
    let gpu_name_cb = gpu_name.clone();
    let mut done_count = 0usize;
    let (mut ok, mut stderr) =
        run_streaming_command(bin, cwd, &base_args, cancel_flag, move |line| {
            if line.ends_with("done") {
                done_count = (done_count + 1).min(total_tiles);
                let pct = 10.0 + (done_count as f64 / total_tiles as f64) * 80.0;
                progress_cb(
                    "processing",
                    pct,
                    &format!("Upscaling tile {} of {}...", done_count, total_tiles),
                    gpu_name_cb.clone(),
                );
            }
        })?;

    if !ok && !cancel_flag.load(Ordering::SeqCst) {
        // Fallback to CPU (-g -1) if Vulkan GPU failed
        let mut cpu_args: Vec<String> = base_args
            .into_iter()
            .take_while(|a| a != "-g")
            .collect();
        cpu_args.push("-g".to_string());
        cpu_args.push("-1".to_string());
        let progress_cb2 = Arc::clone(&on_progress);
        let mut done_cpu = 0usize;
        let res = run_streaming_command(bin, cwd, &cpu_args, cancel_flag, move |line| {
            if line.ends_with("done") {
                done_cpu = (done_cpu + 1).min(total_tiles);
                let pct = 10.0 + (done_cpu as f64 / total_tiles as f64) * 80.0;
                progress_cb2(
                    "processing",
                    pct,
                    &format!("Upscaling tile {} of {} (CPU)...", done_cpu, total_tiles),
                    Some("CPU".to_string()),
                );
            }
        })?;
        ok = res.0;
        stderr = res.1;
    }

    if !ok {
        return Err(format!("Waifu2x upscale failed: {}", stderr.trim()));
    }

    on_progress(
        "stitching",
        92.0,
        "Stitching final high-resolution image...",
        gpu_name,
    );

    let mut final_img = RgbaImage::new(src_w * scale, src_h * scale);
    for t in &tiles {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        let tile_out = image::open(out_dir.join(&t.file_name))
            .map_err(|e| format!("Failed reading upscaled tile: {}", e))?
            .to_rgba8();
        let cropped = image::imageops::crop_imm(
            &tile_out,
            t.pad_left * scale,
            t.pad_top * scale,
            t.core_w * scale,
            t.core_h * scale,
        )
        .to_image();
        final_img
            .copy_from(&cropped, t.dst_x, t.dst_y)
            .map_err(|e| format!("Failed stitching upscaled tile: {}", e))?;
    }
    Ok(final_img)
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
    let gpu = detect_preferred_gpu(&waifu_bin, &waifu_dir, &waifu_dir.join("models-cunet"));
    let gpu_name = gpu.as_ref().map(|(_, n)| n.clone());

    progress(
        "preparing",
        5.0,
        "Preparing image for AI upscaling...",
        gpu_name.clone(),
    );

    let rgba = source.to_rgba8();

    if engine == "waifu2x" || engine == "waifu2x-photo" {
        if !waifu_bin.is_file() {
            return Err(
                "Waifu2x engine is missing. Run `npm run setup:engines` if developing locally."
                    .to_string(),
            );
        }
        let model_folder =
            if engine == "waifu2x-photo" && waifu_dir.join("models-upconv_7_photo").is_dir() {
                waifu_dir.join("models-upconv_7_photo")
            } else {
                waifu_dir.join("models-cunet")
            };
        let clamped_noise = denoise.clamp(-1, 3);

        // Large images use seamless overlapped tiles for true live per-tile % progress & low VRAM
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
            if scale == 1 {
                "Denoising with Waifu2x..."
            } else {
                "Upscaling with Waifu2x..."
            },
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
            return Err(format!("Waifu2x upscale failed: {}", stderr.trim()));
        }
        let upscaled = image::open(&output_png)
            .map_err(|e| format!("Failed to decode upscaled output: {}", e))?;
        return Ok(upscaled.to_rgba8());
    }

    if engine == "realesrgan" || engine == "realesrgan-anime" {
        let dir = resolve_realesrgan_dir(app);
        let bin = dir.join("bin").join(exe_name("realesrgan-ncnn-vulkan"));
        if !bin.is_file() {
            return Err(
                "Real-ESRGAN engine is missing. Run `npm run setup:engines` if developing locally."
                    .to_string(),
            );
        }
        let job = TempJobDir::new("upscale")?;
        let input_png = job.path.join("input.png");
        let output_png = job.path.join("output.png");
        rgba.save_with_format(&input_png, image::ImageFormat::Png)
            .map_err(|e| format!("Failed to stage input image: {}", e))?;

        let models_dir = dir.join("models");
        let model_name = if engine == "realesrgan-anime" {
            "realesrgan-x4plus-anime"
        } else {
            "realesrgan-x4plus"
        };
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
        if let Some((gpu_id, _)) = gpu.as_ref() {
            args.push("-g".to_string());
            args.push(gpu_id.to_string());
        }

        let progress_cb = Arc::clone(&progress);
        let gpu_name_cb = gpu_name.clone();
        let (ok, stderr) = run_streaming_command(&bin, &dir, &args, cancel_flag, move |line| {
            if let Some(pct_str) = line.strip_suffix('%') {
                if let Ok(raw_pct) = pct_str.trim().parse::<f64>() {
                    let mapped = 10.0 + (raw_pct.clamp(0.0, 100.0) / 100.0) * 80.0;
                    progress_cb(
                        "processing",
                        mapped,
                        "Upscaling with Real-ESRGAN...",
                        gpu_name_cb.clone(),
                    );
                }
            }
        })?;

        if !ok || !output_png.is_file() {
            return Err(format!(
                "Real-ESRGAN upscale failed (requires a Vulkan-compatible GPU): {}",
                stderr.trim()
            ));
        }

        progress(
            "finalizing",
            93.0,
            "Finalizing crisp high-resolution output...",
            gpu_name,
        );

        let upscaled = image::open(&output_png)
            .map_err(|e| format!("Failed to decode upscaled output: {}", e))?;
        let (got_w, got_h) = upscaled.dimensions();
        return if got_w != target_w || got_h != target_h {
            Ok(upscaled
                .resize_exact(target_w, target_h, FilterType::Lanczos3)
                .to_rgba8())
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
    fn bundled_waifu2x_and_realesrgan_upscale_live_image() {
        assert!(is_waifu2x_ready(None), "Bundled Waifu2x binary/models missing");
        assert!(is_realesrgan_ready(None), "Bundled Real-ESRGAN binary/models missing");

        let mut sample = RgbaImage::new(32, 24);
        for (x, y, px) in sample.enumerate_pixels_mut() {
            *px = image::Rgba([(x * 7) as u8, (y * 9) as u8, 180, if x < 4 { 0 } else { 255 }]);
        }
        let dyn_img = DynamicImage::ImageRgba8(sample);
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
    }
}
