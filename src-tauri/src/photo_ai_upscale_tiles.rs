use image::imageops::FilterType;
use image::{GenericImage, RgbaImage};
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use crate::photo_ai_progress::{format_upscaler_error, run_streaming_command};
use crate::photo_ai_upscale::TempJobDir;

pub const WAIFU_TILE_CORE: u32 = 1024;
pub const WAIFU_TILE_PAD: u32 = 24;
pub const REALESRGAN_TILE_CORE: u32 = 1024;
pub const REALESRGAN_TILE_PAD: u32 = 32;

struct TileSpec {
    file_name: String,
    dst_x: u32,
    dst_y: u32,
    core_w: u32,
    core_h: u32,
    crop_w: u32,
    crop_h: u32,
    pad_left: u32,
    pad_top: u32,
}

fn stage_tiles(
    rgba: &RgbaImage,
    tile_core: u32,
    tile_pad: u32,
    output_scale: u32,
    in_dir: &Path,
    cancel_flag: &Arc<AtomicBool>,
) -> Result<Vec<TileSpec>, String> {
    let (src_w, src_h) = rgba.dimensions();
    let mut tiles = Vec::new();
    let mut y = 0u32;
    let mut idx = 0usize;

    while y < src_h {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        let core_h = tile_core.min(src_h - y);
        let mut x = 0u32;
        while x < src_w {
            let core_w = tile_core.min(src_w - x);
            let pad_left = x.min(tile_pad);
            let pad_top = y.min(tile_pad);
            let pad_right = (src_w - (x + core_w)).min(tile_pad);
            let pad_bottom = (src_h - (y + core_h)).min(tile_pad);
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
                dst_x: x * output_scale,
                dst_y: y * output_scale,
                core_w,
                core_h,
                crop_w,
                crop_h,
                pad_left,
                pad_top,
            });
            idx += 1;
            x += core_w;
        }
        y += core_h;
    }

    Ok(tiles)
}

/// Seamless overlapped Waifu2x tiling for large images with live per-tile progress and CPU fallback.
pub fn run_waifu2x_tiled<F>(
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

    let tiles = stage_tiles(rgba, WAIFU_TILE_CORE, WAIFU_TILE_PAD, scale, &in_dir, cancel_flag)?;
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
        let mut cpu_args: Vec<String> = base_args.into_iter().take_while(|a| a != "-g").collect();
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
        return Err(format_upscaler_error("Waifu2x", &stderr));
    }

    on_progress("stitching", 92.0, "Stitching final high-resolution image...", gpu_name);

    let mut final_img = RgbaImage::new(src_w * scale, src_h * scale);
    for t in &tiles {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        let tile_path = out_dir.join(&t.file_name);
        let tile_out = image::open(&tile_path)
            .map_err(|e| format!("Failed reading upscaled tile: {}", e))?
            .to_rgba8();
        let _ = fs::remove_file(&tile_path);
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

/// Seamless overlapped Real-ESRGAN tiling for large photos: prevents 250MP+ RAM/VRAM spikes on 2x/4x upscales.
pub fn run_realesrgan_tiled<F>(
    rgba: &RgbaImage,
    bin: &Path,
    cwd: &Path,
    models_dir: &Path,
    model_name: &str,
    target_scale: u32,
    gpu: Option<(i32, String)>,
    cancel_flag: &Arc<AtomicBool>,
    on_progress: Arc<F>,
) -> Result<RgbaImage, String>
where
    F: Fn(&str, f64, &str, Option<String>) + Send + Sync + 'static,
{
    let (src_w, src_h) = rgba.dimensions();
    let gpu_name = gpu.as_ref().map(|(_, n)| n.clone());
    let job = TempJobDir::new("esrgan_tiles")?;
    let in_dir = job.path.join("in");
    let out_dir = job.path.join("out");
    fs::create_dir_all(&in_dir).map_err(|e| format!("Failed creating tile folder: {}", e))?;
    fs::create_dir_all(&out_dir).map_err(|e| format!("Failed creating tile output folder: {}", e))?;

    let tiles = stage_tiles(
        rgba,
        REALESRGAN_TILE_CORE,
        REALESRGAN_TILE_PAD,
        target_scale,
        &in_dir,
        cancel_flag,
    )?;
    let total_tiles = tiles.len().max(1);
    on_progress(
        "processing",
        10.0,
        &format!("Upscaling 0 / {} tiles...", total_tiles),
        gpu_name.clone(),
    );

    let build_args = |tile_flag: Option<&str>, gpu_id_opt: Option<i32>| -> Vec<String> {
        let mut args = vec![
            "-i".to_string(),
            in_dir.to_string_lossy().to_string(),
            "-o".to_string(),
            out_dir.to_string_lossy().to_string(),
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
    let attempts: Vec<(Option<&str>, Option<i32>, &str)> = if preferred_id.is_some() {
        vec![
            (None, preferred_id, "Upscaling tile"),
            (Some("200"), preferred_id, "Retrying (low VRAM) tile"),
            (Some("200"), None, "Retrying on fallback GPU tile"),
        ]
    } else {
        vec![
            (None, None, "Upscaling tile"),
            (Some("200"), None, "Retrying (low VRAM) tile"),
        ]
    };

    let mut ok = false;
    let mut last_stderr = String::new();
    for (attempt_idx, (tile_flag, gpu_opt, label)) in attempts.into_iter().enumerate() {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        if attempt_idx > 0 {
            for t in &tiles {
                let _ = fs::remove_file(out_dir.join(&t.file_name));
            }
        }
        let args = build_args(tile_flag, gpu_opt);
        let progress_cb = Arc::clone(&on_progress);
        let gpu_cb = if gpu_opt.is_some() { gpu_name.clone() } else { None };
        let label_owned = label.to_string();
        let mut done_count = 0usize;
        let (run_ok, stderr) = run_streaming_command(bin, cwd, &args, cancel_flag, move |line| {
            if line.ends_with("done") {
                done_count = (done_count + 1).min(total_tiles);
                let pct = 10.0 + (done_count as f64 / total_tiles as f64) * 80.0;
                progress_cb(
                    "processing",
                    pct,
                    &format!("{} {} of {}...", label_owned, done_count, total_tiles),
                    gpu_cb.clone(),
                );
            }
        })?;
        ok = run_ok && tiles.iter().all(|t| out_dir.join(&t.file_name).is_file());
        last_stderr = stderr;
        if ok {
            break;
        }
    }

    if !ok {
        return Err(format_upscaler_error("Real-ESRGAN", &last_stderr));
    }

    on_progress("stitching", 92.0, "Stitching final high-resolution image...", gpu_name);

    let mut final_img = RgbaImage::new(src_w * target_scale, src_h * target_scale);
    for t in &tiles {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        let tile_path = out_dir.join(&t.file_name);
        let decoded = image::open(&tile_path)
            .map_err(|e| format!("Failed reading upscaled tile: {}", e))?;
        let _ = fs::remove_file(&tile_path);

        // Resize the full padded 4x tile to target_scale BEFORE cropping padding so Lanczos3 samples real neighbors with zero seams.
        let scaled_tile = if target_scale != 4 {
            decoded
                .resize_exact(
                    t.crop_w * target_scale,
                    t.crop_h * target_scale,
                    FilterType::Lanczos3,
                )
                .to_rgba8()
        } else {
            decoded.to_rgba8()
        };

        let cropped = image::imageops::crop_imm(
            &scaled_tile,
            t.pad_left * target_scale,
            t.pad_top * target_scale,
            t.core_w * target_scale,
            t.core_h * target_scale,
        )
        .to_image();
        final_img
            .copy_from(&cropped, t.dst_x, t.dst_y)
            .map_err(|e| format!("Failed stitching upscaled tile: {}", e))?;
    }
    Ok(final_img)
}
