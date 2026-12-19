use crate::ffmpeg_engine::{RawScanFrame, SCAN_H, SCAN_W};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::DynamicImage;
use serde::Serialize;
use std::io::Cursor;

const W: usize = SCAN_W as usize;
const H: usize = SCAN_H as usize;

#[derive(Debug, Clone, Serialize)]
pub struct DetectedLectureSlide {
    pub id: String,
    #[serde(rename = "timestampSec")]
    pub timestamp_sec: f64,
    #[serde(rename = "timestampLabel")]
    pub timestamp_label: String,
    #[serde(rename = "imagePath")]
    pub image_path: String,
    #[serde(rename = "previewDataUrl")]
    pub preview_data_url: String,
}

pub struct AnalyzedFrame {
    pub timestamp: f64,
    pub luma: Vec<u8>,
    /// Binary high-contrast writing/diagram edge map inside the board area.
    pub edges: Vec<u8>,
    pub edge_count: usize,
    /// Motion relative to neighboring frames (`0.0` still .. `1.0` heavy movement).
    pub motion: f32,
}

pub fn format_timestamp(sec: f64) -> String {
    let total = sec.max(0.0).round() as u64;
    let h = total / 3600;
    let m = (total % 3600) / 60;
    let s = total % 60;
    if h > 0 {
        format!("{}:{:02}:{:02}", h, m, s)
    } else {
        format!("{:02}:{:02}", m, s)
    }
}

/// Converts raw `160x90` RGB frames into board-edge maps and neighbor stillness scores.
pub fn analyze_scan_frames(raw_frames: &[RawScanFrame]) -> Vec<AnalyzedFrame> {
    let n = raw_frames.len();
    let mut lumas: Vec<Vec<u8>> = Vec::with_capacity(n);

    for rf in raw_frames {
        let mut luma = vec![0u8; W * H];
        for i in 0..(W * H) {
            let p = i * 3;
            let r = rf.rgb[p] as u32;
            let g = rf.rgb[p + 1] as u32;
            let b = rf.rgb[p + 2] as u32;
            luma[i] = ((77 * r + 150 * g + 29 * b) >> 8) as u8;
        }
        lumas.push(luma);
    }

    let y_top = (H as f32 * 0.06) as usize;
    let y_bot = (H as f32 * 0.92) as usize;
    let x_left = (W as f32 * 0.03) as usize;
    let x_right = (W as f32 * 0.97) as usize;

    let mut out = Vec::with_capacity(n);
    for idx in 0..n {
        let cur = &lumas[idx];
        let mut edges = vec![0u8; W * H];
        let mut edge_count = 0usize;

        for y in y_top.max(1)..y_bot.min(H - 1) {
            let row = y * W;
            for x in x_left.max(1)..x_right.min(W - 1) {
                let i = row + x;
                let gx = (cur[i + 1] as i32 - cur[i - 1] as i32).abs();
                let gy = (cur[i + W] as i32 - cur[i - W] as i32).abs();
                if gx + gy >= 28 {
                    edges[i] = 1;
                    edge_count += 1;
                }
            }
        }

        // Measure pixel motion vs previous and next frame (low = speaker still or absent)
        let mut diff_sum = 0usize;
        let mut comps = 0usize;
        for nb in [idx.checked_sub(1), (idx + 1 < n).then_some(idx + 1)]
            .into_iter()
            .flatten()
        {
            let other = &lumas[nb];
            for i in 0..(W * H) {
                if (cur[i] as i32 - other[i] as i32).abs() > 16 {
                    diff_sum += 1;
                }
            }
            comps += 1;
        }
        let motion = if comps > 0 {
            (diff_sum as f32 / (comps * W * H) as f32).clamp(0.0, 1.0)
        } else {
            0.0
        };

        out.push(AnalyzedFrame {
            timestamp: raw_frames[idx].timestamp,
            luma: lumas[idx].clone(),
            edges,
            edge_count,
            motion,
        });
    }
    out
}

/// Fraction of `a`'s edges that still appear within ±1px in `b` (`1.0` = same board, `0.0` = cleared).
fn edge_survival(a: &[u8], b: &[u8]) -> f32 {
    let mut total = 0usize;
    let mut kept = 0usize;
    for y in 1..(H - 1) {
        let row = y * W;
        for x in 1..(W - 1) {
            let i = row + x;
            if a[i] == 1 {
                total += 1;
                if b[i] == 1
                    || b[i - 1] == 1
                    || b[i + 1] == 1
                    || b[i - W] == 1
                    || b[i + W] == 1
                {
                    kept += 1;
                }
            }
        }
    }
    if total < 45 {
        return 1.0;
    }
    kept as f32 / total as f32
}

/// Symmetric board-edge difference (`0.0` = identical writing, `1.0` = completely different).
fn board_edge_change(a: &[u8], b: &[u8]) -> f32 {
    let s_ab = edge_survival(a, b);
    let s_ba = edge_survival(b, a);
    1.0 - s_ab.min(s_ba)
}

/// Picks the cleanest, most complete real frame inside `indices` (high writing density + low motion).
fn best_frame_in_slice(frames: &[AnalyzedFrame], indices: &[usize]) -> usize {
    let mut best_idx = indices[0];
    let mut best_score = f32::NEG_INFINITY;
    let len = indices.len().max(1) as f32;

    for (pos, &idx) in indices.iter().enumerate() {
        let f = &frames[idx];
        // Slight bias toward later frames in the window so newly written answers win
        let recency = 0.88 + 0.16 * (pos as f32 / len);
        let stillness = 1.0 - 0.50 * f.motion;
        let score = (f.edge_count as f32) * stillness * recency;
        if score > best_score {
            best_score = score;
            best_idx = idx;
        }
    }
    best_idx
}

/// Finds all potential board pages as real frame indices, erring on the side of never missing a
/// finished slide so the user can visually pick the cleanest pages for their PDF.
pub fn detect_candidate_frame_indices(
    frames: &[AnalyzedFrame],
    sensitivity: &str,
) -> Vec<usize> {
    if frames.is_empty() {
        return Vec::new();
    }

    // (page-turn split threshold, milestone window sec, milestone novelty threshold, min gap sec)
    let (split_thresh, window_sec, novelty_thresh, min_gap_sec) = match sensitivity {
        "low" => (0.35_f32, 0.0_f64, 0.34_f32, 8.0_f64),
        "high" => (0.56_f32, 24.0_f64, 0.16_f32, 4.0_f64),
        _ => (0.46_f32, 42.0_f64, 0.22_f32, 5.0_f64), // balanced = generous "all potential pages"
    };

    // 1) Segment video into board pages wherever existing writing clears/changes
    let mut segments: Vec<Vec<usize>> = Vec::new();
    let mut cur_seg: Vec<usize> = vec![0];
    let mut anchor_idx = 0usize;

    for i in 1..frames.len() {
        let surv = edge_survival(&frames[anchor_idx].edges, &frames[i].edges);
        if surv < split_thresh {
            segments.push(std::mem::take(&mut cur_seg));
            cur_seg.push(i);
            anchor_idx = i;
        } else {
            cur_seg.push(i);
            // Advance anchor when the board grows noticeably richer so progressive writing stays tracked
            if frames[i].edge_count > frames[anchor_idx].edge_count + 40 {
                anchor_idx = i;
            }
        }
    }
    if !cur_seg.is_empty() {
        segments.push(cur_seg);
    }

    // 2) Within each segment, capture milestone peaks (for long progressive slides) + final peak
    let mut picks: Vec<usize> = Vec::new();
    let min_edges = 65usize;

    for seg in &segments {
        if seg.is_empty() {
            continue;
        }
        let seg_start_t = frames[seg[0]].timestamp;
        let seg_end_t = frames[*seg.last().unwrap()].timestamp;

        // Add intermediate milestones for long segments in balanced/high mode so nothing erased
        // mid-slide or written in stages is ever missed.
        if window_sec > 0.0 && (seg_end_t - seg_start_t) >= window_sec * 1.15 {
            let mut win_start = seg_start_t;
            while win_start < seg_end_t - (window_sec * 0.45) {
                let win_end = win_start + window_sec;
                let slice: Vec<usize> = seg
                    .iter()
                    .copied()
                    .filter(|&i| frames[i].timestamp >= win_start && frames[i].timestamp < win_end)
                    .collect();
                if !slice.is_empty() {
                    let cand = best_frame_in_slice(frames, &slice);
                    if frames[cand].edge_count >= min_edges {
                        let is_novel = picks.last().map_or(true, |&prev| {
                            board_edge_change(&frames[prev].edges, &frames[cand].edges)
                                >= novelty_thresh
                        });
                        if is_novel {
                            picks.push(cand);
                        }
                    }
                }
                win_start = win_end;
            }
        }

        // Always pick the cleanest completed moment from the final 40% of this segment!
        let tail_start = (seg.len() * 60) / 100;
        let tail = &seg[tail_start.min(seg.len() - 1)..];
        let end_cand = best_frame_in_slice(frames, tail);
        if frames[end_cand].edge_count >= min_edges || picks.is_empty() {
            let should_push = match picks.last().copied() {
                None => true,
                Some(prev) => {
                    let dt = frames[end_cand].timestamp - frames[prev].timestamp;
                    let chg = board_edge_change(&frames[prev].edges, &frames[end_cand].edges);
                    let surv = edge_survival(&frames[prev].edges, &frames[end_cand].edges);
                    let more_writing = frames[end_cand].edge_count > frames[prev].edge_count + 35;
                    (dt >= min_gap_sec && (chg >= novelty_thresh * 0.85 || more_writing))
                        || surv < split_thresh
                }
            };
            if should_push {
                picks.push(end_cand);
            }
        }
    }

    if picks.is_empty() {
        picks.push(best_frame_in_slice(frames, &(0..frames.len()).collect::<Vec<_>>()));
    }

    // Ensure strict chronological order & no exact duplicates
    picks.sort_unstable();
    picks.dedup();
    picks
}

/// Encodes a fast base64 JPEG preview thumbnail for the review grid.
pub fn encode_preview_data_url(img: &DynamicImage, max_width: u32) -> Result<String, String> {
    let resized = if img.width() > max_width {
        let new_h = ((img.height() as f64 * max_width as f64) / img.width() as f64)
            .round()
            .max(1.0) as u32;
        img.resize_exact(max_width, new_h, FilterType::Triangle)
    } else {
        img.clone()
    };
    let rgb = resized.to_rgb8();
    let mut buf = Cursor::new(Vec::new());
    let mut enc = JpegEncoder::new_with_quality(&mut buf, 80);
    enc.encode(
        rgb.as_raw(),
        rgb.width(),
        rgb.height(),
        image::ExtendedColorType::Rgb8,
    )
    .map_err(|e| format!("Failed encoding preview: {}", e))?;
    Ok(format!("data:image/jpeg;base64,{}", BASE64.encode(buf.into_inner())))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_board_frame(ts: f64, lines: usize, offset: usize) -> RawScanFrame {
        let mut rgb = vec![16u8; W * H * 3];
        for l in 0..lines {
            let y = (14 + l * 9 + offset) % (H - 12);
            for x in 14..(W - 14) {
                let p = (y * W + x) * 3;
                rgb[p] = 235;
                rgb[p + 1] = 235;
                rgb[p + 2] = 210;
            }
        }
        RawScanFrame { timestamp: ts, rgb }
    }

    #[test]
    fn captures_all_pages_and_final_progressive_writing() {
        let mut raw = Vec::new();
        // Page 1: progressive writing from 0s to 80s (2 lines -> 5 lines)
        for i in 0..40 {
            let lines = 2 + (i / 10);
            raw.push(make_board_frame((i * 2) as f64, lines, 0));
        }
        // Page 2: completely different layout from 82s to 140s
        for i in 0..30 {
            raw.push(make_board_frame(82.0 + (i * 2) as f64, 4, 4));
        }
        let analyzed = analyze_scan_frames(&raw);
        let picks = detect_candidate_frame_indices(&analyzed, "balanced");
        assert!(picks.len() >= 2, "Should capture at least both pages, got {:?}", picks);
        // Last pick should be near the end of page 2
        let last_ts = analyzed[*picks.last().unwrap()].timestamp;
        assert!(last_ts >= 110.0, "Expected final pick near end of page 2, got {}", last_ts);
    }
}
