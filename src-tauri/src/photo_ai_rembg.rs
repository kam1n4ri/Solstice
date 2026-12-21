use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView, GrayImage, Luma, RgbaImage};
use ort::environment::Environment;
use ort::session::builder::GraphOptimizationLevel;
use ort::session::Session;
use ort::value::Tensor;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use tauri::AppHandle;

use crate::photo_ai_models::resolve_model_path;
use crate::photo_ai_progress::emit_job_progress;
use crate::photo_ai_upscale::resolve_engine_dir;

const MODEL_INPUT_SIZE: u32 = 1024;

static ORT_ENV: OnceLock<Result<Environment, String>> = OnceLock::new();
static CACHED_SESSION: OnceLock<Mutex<Option<(String, Session)>>> = OnceLock::new();

fn ort_lib_name() -> &'static str {
    if cfg!(windows) {
        "onnxruntime.dll"
    } else if cfg!(target_os = "macos") {
        "libonnxruntime.dylib"
    } else {
        "libonnxruntime.so"
    }
}

pub fn resolve_onnxruntime_lib(app: Option<&AppHandle>) -> PathBuf {
    let lib_name = ort_lib_name();
    let dir = resolve_engine_dir(app, "onnxruntime", Path::new(lib_name));
    dir.join(lib_name)
}

pub fn is_onnxruntime_ready(app: Option<&AppHandle>) -> bool {
    resolve_onnxruntime_lib(app).is_file()
}

fn get_ort_env(app: Option<&AppHandle>) -> Result<&'static Environment, String> {
    let res = ORT_ENV.get_or_init(|| {
        let lib_path = resolve_onnxruntime_lib(app);
        if !lib_path.is_file() {
            return Err(format!(
                "ONNX Runtime library missing ({}). Run `npm run setup:engines` if developing locally.",
                lib_path.display()
            ));
        }
        ort::init_from(&lib_path)
            .map_err(|e| format!("Failed to load ONNX Runtime library: {}", e))?
            .with_name("solstice-photo-ai")
            .build()
            .map_err(|e| format!("Failed to initialize ONNX Runtime: {}", e))
    });
    match res {
        Ok(env) => Ok(env),
        Err(e) => Err(e.clone()),
    }
}

fn session_cache() -> &'static Mutex<Option<(String, Session)>> {
    CACHED_SESSION.get_or_init(|| Mutex::new(None))
}

/// Drops any cached ONNX session for `model_id` (e.g. before deleting the `.onnx` file).
pub fn evict_cached_session(model_id: &str) {
    if let Ok(mut guard) = session_cache().lock() {
        if let Some((cached_id, _)) = guard.as_ref() {
            if cached_id == model_id {
                *guard = None;
            }
        }
    }
}

fn preprocess_image(source: &DynamicImage, model_id: &str) -> Vec<f32> {
    let resized = source
        .resize_exact(MODEL_INPUT_SIZE, MODEL_INPUT_SIZE, FilterType::Triangle)
        .to_rgb8();

    let (mean, std) = if model_id == "isnet-anime" {
        ([0.5_f32, 0.5_f32, 0.5_f32], [1.0_f32, 1.0_f32, 1.0_f32])
    } else {
        // BiRefNet ImageNet normalization
        ([0.485_f32, 0.456_f32, 0.406_f32], [0.229_f32, 0.224_f32, 0.225_f32])
    };

    let hw = (MODEL_INPUT_SIZE as usize) * (MODEL_INPUT_SIZE as usize);
    let mut tensor_data = vec![0.0_f32; 3 * hw];
    let raw = resized.as_raw();

    for i in 0..hw {
        let base = i * 3;
        let r = raw[base] as f32 / 255.0;
        let g = raw[base + 1] as f32 / 255.0;
        let b = raw[base + 2] as f32 / 255.0;
        tensor_data[i] = (r - mean[0]) / std[0];
        tensor_data[hw + i] = (g - mean[1]) / std[1];
        tensor_data[2 * hw + i] = (b - mean[2]) / std[2];
    }
    tensor_data
}

fn logits_to_alpha_mask(logits: &[f32], out_h: u32, out_w: u32, apply_sigmoid: bool) -> GrayImage {
    let count = (out_h as usize) * (out_w as usize);
    let slice = &logits[..count.min(logits.len())];

    let mut probs = Vec::with_capacity(slice.len());
    let mut min_v = f32::INFINITY;
    let mut max_v = f32::NEG_INFINITY;

    for &v in slice {
        let p = if apply_sigmoid {
            1.0 / (1.0 + (-v.clamp(-30.0, 30.0)).exp())
        } else {
            v
        };
        if p < min_v {
            min_v = p;
        }
        if p > max_v {
            max_v = p;
        }
        probs.push(p);
    }

    let range = max_v - min_v;
    let mut gray = GrayImage::new(out_w, out_h);
    for (idx, &p) in probs.iter().enumerate() {
        let norm = if apply_sigmoid {
            // BiRefNet sigmoid is already well-calibrated in [0..1]
            p.clamp(0.0, 1.0)
        } else if range > 1e-6 {
            ((p - min_v) / range).clamp(0.0, 1.0)
        } else {
            p.clamp(0.0, 1.0)
        };
        let x = (idx as u32) % out_w;
        let y = (idx as u32) / out_w;
        gray.put_pixel(x, y, Luma([(norm * 255.0).round() as u8]));
    }
    gray
}

/// Predicts a full-resolution grayscale alpha matte matching `source` dimensions.
pub fn predict_alpha_matte(
    app: &AppHandle,
    source: &DynamicImage,
    model_id: &str,
    cancel_flag: &Arc<AtomicBool>,
) -> Result<GrayImage, String> {
    let model_path = resolve_model_path(app, model_id)?;
    if !model_path.is_file() {
        return Err(format!(
            "Background removal model '{}' is not downloaded yet. Click Download first.",
            model_id
        ));
    }

    let (orig_w, orig_h) = source.dimensions();
    if orig_w == 0 || orig_h == 0 {
        return Err("Source image has invalid dimensions.".to_string());
    }

    if cancel_flag.load(Ordering::SeqCst) {
        return Err("Canceled.".to_string());
    }
    emit_job_progress(Some(app), "rembg", "preparing", 12.0, "Preparing image for AI cutout...", None);

    let env = get_ort_env(Some(app))?;
    let input_data = preprocess_image(source, model_id);
    let input_tensor = Tensor::from_array((
        [1_usize, 3, MODEL_INPUT_SIZE as usize, MODEL_INPUT_SIZE as usize],
        input_data,
    ))
    .map_err(|e| format!("Failed to prepare model input tensor: {}", e))?;

    let mut guard = session_cache()
        .lock()
        .map_err(|_| "AI session lock poisoned.".to_string())?;

    let needs_load = match guard.as_ref() {
        Some((cached_id, _)) => cached_id != model_id,
        None => true,
    };

    if needs_load {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Canceled.".to_string());
        }
        emit_job_progress(Some(app), "rembg", "loading", 30.0, "Loading local AI cutout model...", None);
        // Release previous session before loading a new model to avoid double RAM usage
        *guard = None;
        let threads = std::thread::available_parallelism()
            .map(|n| n.get().clamp(1, 8))
            .unwrap_or(4);
        let session = Session::builder(env)
            .map_err(|e| format!("Failed to create ONNX session builder: {}", e))?
            .with_optimization_level(GraphOptimizationLevel::Level3)
            .map_err(|e| format!("Failed to configure ONNX optimization: {}", e))?
            .with_intra_threads(threads)
            .map_err(|e| format!("Failed to configure ONNX threads: {}", e))?
            .commit_from_file(&model_path)
            .map_err(|e| format!("Failed to load AI model file: {}", e))?;
        *guard = Some((model_id.to_string(), session));
    }

    if cancel_flag.load(Ordering::SeqCst) {
        return Err("Canceled.".to_string());
    }
    emit_job_progress(Some(app), "rembg", "processing", 58.0, "Analyzing subject & fine edges...", None);

    let (_, session) = guard.as_mut().expect("session just populated");
    let outputs = session
        .run(ort::inputs![input_tensor])
        .map_err(|e| format!("AI background removal failed during inference: {}", e))?;

    if cancel_flag.load(Ordering::SeqCst) {
        return Err("Canceled.".to_string());
    }
    emit_job_progress(Some(app), "rembg", "finalizing", 86.0, "Refining cutout edges...", None);

    if outputs.len() == 0 {
        return Err("AI model returned no output tensor.".to_string());
    }

    // BiRefNet outputs final prediction at the last output slot; ISNet outputs at slot 0 (or single output).
    let out_idx = if model_id == "isnet-anime" {
        0
    } else {
        outputs.len() - 1
    };
    let (shape, raw_out) = outputs[out_idx]
        .try_extract_tensor::<f32>()
        .map_err(|e| format!("Failed to read model output tensor: {}", e))?;

    let dims: Vec<u32> = shape.iter().map(|&d| d.max(1) as u32).collect();
    let (out_h, out_w) = if dims.len() >= 2 {
        (dims[dims.len() - 2], dims[dims.len() - 1])
    } else {
        (MODEL_INPUT_SIZE, MODEL_INPUT_SIZE)
    };

    let apply_sigmoid = model_id != "isnet-anime";
    let mask_1024 = logits_to_alpha_mask(raw_out, out_h, out_w, apply_sigmoid);
    drop(outputs);
    drop(guard);

    if orig_w == out_w && orig_h == out_h {
        Ok(mask_1024)
    } else {
        Ok(DynamicImage::ImageLuma8(mask_1024)
            .resize_exact(orig_w, orig_h, FilterType::CatmullRom)
            .to_luma8())
    }
}

/// Applies predicted alpha matte onto original RGBA pixels (preserving existing transparency).
pub fn apply_matte_to_cutout(source: &DynamicImage, matte: &GrayImage) -> RgbaImage {
    let mut rgba = source.to_rgba8();
    let (w, h) = rgba.dimensions();
    for y in 0..h {
        for x in 0..w {
            let p = rgba.get_pixel_mut(x, y);
            let m = matte.get_pixel(x, y)[0] as u16;
            let orig_a = p[3] as u16;
            p[3] = ((orig_a * m + 127) / 255) as u8;
        }
    }
    rgba
}

/// Converts a grayscale matte into an opaque RGBA grayscale image (`[m, m, m, 255]`) for painted masks.
pub fn matte_to_mask_rgba(matte: &GrayImage) -> RgbaImage {
    let (w, h) = matte.dimensions();
    let mut out = RgbaImage::new(w, h);
    for y in 0..h {
        for x in 0..w {
            let v = matte.get_pixel(x, y)[0];
            out.put_pixel(x, y, image::Rgba([v, v, v, 255]));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sigmoid_mask_converts_logits_cleanly() {
        let logits = vec![-10.0, 0.0, 10.0, 2.0];
        let mask = logits_to_alpha_mask(&logits, 2, 2, true);
        assert!(mask.get_pixel(0, 0)[0] < 5);
        assert!((mask.get_pixel(1, 0)[0] as i32 - 128).abs() <= 2);
        assert!(mask.get_pixel(0, 1)[0] > 250);
    }

    #[test]
    fn matte_to_cutout_multiplies_alpha() {
        let mut src = RgbaImage::new(2, 1);
        src.put_pixel(0, 0, image::Rgba([200, 100, 50, 255]));
        src.put_pixel(1, 0, image::Rgba([200, 100, 50, 100]));
        let mut matte = GrayImage::new(2, 1);
        matte.put_pixel(0, 0, Luma([0]));
        matte.put_pixel(1, 0, Luma([128]));
        let cut = apply_matte_to_cutout(&DynamicImage::ImageRgba8(src), &matte);
        assert_eq!(cut.get_pixel(0, 0)[3], 0);
        assert!((cut.get_pixel(1, 0)[3] as i32 - 50).abs() <= 2);
    }

    #[test]
    fn bundled_onnxruntime_initializes_cleanly() {
        assert!(is_onnxruntime_ready(None), "Bundled ONNX Runtime shared library missing");
        let env = get_ort_env(None);
        assert!(env.is_ok(), "ONNX Runtime failed to initialize: {:?}", env.err());
    }
}
