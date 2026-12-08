const A4_WIDTH: f64 = 595.28;
const A4_HEIGHT: f64 = 841.89;

pub enum PreparedImage {
    Jpeg {
        width: u32,
        height: u32,
        device_gray: bool,
        raw: Vec<u8>,
    },
    FlateRgb {
        width: u32,
        height: u32,
        rgb_zlib: Vec<u8>,
        alpha_zlib: Option<Vec<u8>>,
    },
}

/// Serializes prepared raster XObjects into a standalone PDF 1.4 byte stream with xref table.
pub fn serialize_images_pdf(
    images: &[PreparedImage],
    fit_mode: &str,
    orientation: &str,
    margin: f64,
) -> Vec<u8> {
    serialize_images_pdf_internal(images, fit_mode, orientation, margin, None)
}

/// Serializes a single raster image stretched exactly to a given PDF page box (in points).
pub fn serialize_exact_page_pdf(img: &PreparedImage, page_w: f64, page_h: f64) -> Vec<u8> {
    serialize_images_pdf_internal(
        std::slice::from_ref(img),
        "exact",
        "portrait",
        0.0,
        Some(&[(page_w, page_h)]),
    )
}

fn serialize_images_pdf_internal(
    images: &[PreparedImage],
    fit_mode: &str,
    orientation: &str,
    margin: f64,
    exact_boxes: Option<&[(f64, f64)]>,
) -> Vec<u8> {
    let mut pdf = Vec::<u8>::with_capacity(1024 * 64);
    pdf.extend_from_slice(b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

    let mut offsets = vec![0usize; 3];
    let mut next_id = 3usize;
    let mut page_ids = Vec::with_capacity(images.len());
    let mut page_entries = Vec::with_capacity(images.len());

    for (idx, img) in images.iter().enumerate() {
        let (img_w, img_h, smask_id) = match img {
            PreparedImage::Jpeg { width, height, .. } => (*width as f64, *height as f64, None),
            PreparedImage::FlateRgb {
                width,
                height,
                alpha_zlib,
                ..
            } => {
                let smask = alpha_zlib.as_ref().map(|_| {
                    let id = next_id;
                    next_id += 1;
                    id
                });
                (*width as f64, *height as f64, smask)
            }
        };

        let img_id = next_id;
        let content_id = next_id + 1;
        let page_id = next_id + 2;
        next_id += 3;
        page_ids.push(page_id);

        if let (
            Some(sm_id),
            PreparedImage::FlateRgb {
                width,
                height,
                alpha_zlib: Some(az),
                ..
            },
        ) = (smask_id, img)
        {
            while offsets.len() <= sm_id {
                offsets.push(0);
            }
            offsets[sm_id] = pdf.len();
            let header = format!(
                "{} 0 obj\n<< /Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length {} >>\nstream\n",
                sm_id, width, height, az.len()
            );
            pdf.extend_from_slice(header.as_bytes());
            pdf.extend_from_slice(az);
            pdf.extend_from_slice(b"\nendstream\nendobj\n");
        }

        while offsets.len() <= img_id {
            offsets.push(0);
        }
        offsets[img_id] = pdf.len();
        match img {
            PreparedImage::Jpeg {
                width,
                height,
                device_gray,
                raw,
            } => {
                let cs = if *device_gray { "DeviceGray" } else { "DeviceRGB" };
                let header = format!(
                    "{} 0 obj\n<< /Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /{} /BitsPerComponent 8 /Filter /DCTDecode /Length {} >>\nstream\n",
                    img_id, width, height, cs, raw.len()
                );
                pdf.extend_from_slice(header.as_bytes());
                pdf.extend_from_slice(raw);
                pdf.extend_from_slice(b"\nendstream\nendobj\n");
            }
            PreparedImage::FlateRgb {
                width,
                height,
                rgb_zlib,
                ..
            } => {
                let smask_entry = smask_id
                    .map(|id| format!(" /SMask {} 0 R", id))
                    .unwrap_or_default();
                let header = format!(
                    "{} 0 obj\n<< /Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /DeviceRGB /BitsPerComponent 8{} /Filter /FlateDecode /Length {} >>\nstream\n",
                    img_id, width, height, smask_entry, rgb_zlib.len()
                );
                pdf.extend_from_slice(header.as_bytes());
                pdf.extend_from_slice(rgb_zlib);
                pdf.extend_from_slice(b"\nendstream\nendobj\n");
            }
        }

        let (page_w, page_h) = exact_boxes
            .and_then(|boxes| boxes.get(idx).copied())
            .unwrap_or_else(|| compute_page_box(fit_mode, orientation, margin, img_w, img_h));
        let (draw_w, draw_h) = if fit_mode == "exact" {
            (page_w, page_h)
        } else {
            compute_draw_size(fit_mode, margin, page_w, page_h, img_w, img_h)
        };
        let draw_x = (page_w - draw_w) / 2.0;
        let draw_y = (page_h - draw_h) / 2.0;

        let stream_cmd = format!(
            "q\n{:.4} 0 0 {:.4} {:.4} {:.4} cm\n/Im0 Do\nQ\n",
            draw_w, draw_h, draw_x, draw_y
        );

        while offsets.len() <= content_id {
            offsets.push(0);
        }
        offsets[content_id] = pdf.len();
        let content_obj = format!(
            "{} 0 obj\n<< /Length {} >>\nstream\n{}endstream\nendobj\n",
            content_id,
            stream_cmd.len(),
            stream_cmd
        );
        pdf.extend_from_slice(content_obj.as_bytes());
        page_entries.push((page_id, page_w, page_h, img_id, content_id));
    }

    for (page_id, page_w, page_h, img_id, content_id) in page_entries {
        while offsets.len() <= page_id {
            offsets.push(0);
        }
        offsets[page_id] = pdf.len();
        let page_obj = format!(
            "{} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {:.2} {:.2}] /Resources << /XObject << /Im0 {} 0 R >> >> /Contents {} 0 R >>\nendobj\n",
            page_id, page_w, page_h, img_id, content_id
        );
        pdf.extend_from_slice(page_obj.as_bytes());
    }

    let kids: Vec<String> = page_ids.iter().map(|id| format!("{} 0 R", id)).collect();
    offsets[2] = pdf.len();
    pdf.extend_from_slice(
        format!(
            "2 0 obj\n<< /Type /Pages /Kids [{}] /Count {} >>\nendobj\n",
            kids.join(" "),
            page_ids.len()
        )
        .as_bytes(),
    );

    offsets[1] = pdf.len();
    pdf.extend_from_slice(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    let xref_start = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", offsets.len()).as_bytes());
    for off in offsets.iter().skip(1) {
        pdf.extend_from_slice(format!("{:010} 00000 n \n", off).as_bytes());
    }
    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{}\n%%EOF\n",
            offsets.len(),
            xref_start
        )
        .as_bytes(),
    );
    pdf
}

fn compute_page_box(
    fit_mode: &str,
    orientation: &str,
    margin: f64,
    img_w: f64,
    img_h: f64,
) -> (f64, f64) {
    if fit_mode == "original" {
        return (img_w + margin * 2.0, img_h + margin * 2.0);
    }
    let is_landscape = match orientation {
        "landscape" => true,
        "auto" => img_w > img_h,
        _ => false,
    };
    if is_landscape {
        (A4_HEIGHT, A4_WIDTH)
    } else {
        (A4_WIDTH, A4_HEIGHT)
    }
}

fn compute_draw_size(
    fit_mode: &str,
    margin: f64,
    page_w: f64,
    page_h: f64,
    img_w: f64,
    img_h: f64,
) -> (f64, f64) {
    let avail_w = (page_w - margin * 2.0).max(10.0);
    let avail_h = (page_h - margin * 2.0).max(10.0);
    if fit_mode == "a4-contain" {
        let scale = (avail_w / img_w).min(avail_h / img_h).min(1.0);
        (img_w * scale, img_h * scale)
    } else if fit_mode == "a4-cover" {
        let scale = (avail_w / img_w).max(avail_h / img_h);
        (img_w * scale, img_h * scale)
    } else {
        (img_w, img_h)
    }
}
