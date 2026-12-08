use super::*;

fn empty_pdf() -> Vec<u8> {
    let job = QpdfJobDir::create().unwrap();
    let out = job.file("empty.pdf");
    run_qpdf(
        None,
        &["--empty".to_string(), out.to_string_lossy().to_string()],
    )
    .unwrap();
    fs::read(&out).unwrap()
}

#[test]
fn qpdf_protect_and_unlock_roundtrip() {
    let raw = empty_pdf();
    let encrypted = protect_pdf_bytes(None, &raw, "secret123", None, true, false).unwrap();
    assert_ne!(encrypted, raw);

    let bad = unlock_pdf_bytes(None, &encrypted, Some("wrongpw"));
    assert!(bad.is_err());

    let unlocked = unlock_pdf_bytes(None, &encrypted, Some("secret123")).unwrap();
    assert_eq!(count_pdf_pages(None, &unlocked), Some(0));
}

#[test]
fn qpdf_compress_presets_succeed() {
    let mut enc = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
    enc.write_all(&vec![120u8; 32 * 32 * 3]).unwrap();
    let rgb_zlib = enc.finish().unwrap();
    let img = crate::pdf_writer::PreparedImage::FlateRgb {
        width: 32,
        height: 32,
        rgb_zlib,
        alpha_zlib: None,
    };
    let raw = crate::pdf_writer::serialize_images_pdf(&[img], "a4-contain", "portrait", 12.0);
    for preset in [
        CompressionPreset::Light,
        CompressionPreset::Balanced,
        CompressionPreset::Maximum,
    ] {
        let (out, _) = compress_pdf_bytes(None, &raw, preset).unwrap();
        assert!(out.starts_with(b"%PDF-"));
        assert!(out.len() <= raw.len());
    }
    let empty = empty_pdf();
    let (out_empty, _) = compress_pdf_bytes(None, &empty, CompressionPreset::Maximum).unwrap();
    assert!(out_empty.starts_with(b"%PDF-"));
}
