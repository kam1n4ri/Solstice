use std::path::{Path, PathBuf};
use tauri::{path::BaseDirectory, AppHandle, Manager};

/// Strips Windows extended-length verbatim path prefixes (`\\?\` and `\\?\UNC\`)
/// that Tauri's `resource_dir()` and `std::fs::canonicalize()` produce on Windows.
/// Many bundled native engines (Real-ESRGAN, Waifu2x, Tesseract, yt-dlp, cmd/explorer)
/// misinterpret `\\?\C:\...` as a relative or invalid path.
pub fn clean_native_path(path: PathBuf) -> PathBuf {
    if let Some(raw) = path.to_str() {
        if let Some(unc) = raw.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{}", unc));
        }
        if let Some(stripped) = raw.strip_prefix(r"\\?\") {
            let bytes = stripped.as_bytes();
            if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
                return PathBuf::from(stripped);
            }
        }
    }
    path
}

/// Returns a cleaned OS temp directory path free of Windows `\\?\` prefixes.
pub fn clean_temp_dir() -> PathBuf {
    clean_native_path(std::env::temp_dir())
}

/// Resolves a bundled resource under `resources/` across packaged installers
/// (Windows NSIS/MSI, macOS `.app`, Linux bundles) and local dev builds, always
/// returning a cleaned native path without Windows `\\?\` prefixes.
pub fn resolve_bundled_resource(
    app: Option<&AppHandle>,
    rel: &Path,
    check_rel: Option<&Path>,
) -> Option<PathBuf> {
    let matches_check = |base: &Path| -> bool {
        match check_rel {
            Some(sub) => base.join(sub).exists(),
            None => base.exists(),
        }
    };

    if let Some(handle) = app {
        if let Ok(path) = handle.path().resolve(rel, BaseDirectory::Resource) {
            let cleaned = clean_native_path(path);
            if matches_check(&cleaned) {
                return Some(cleaned);
            }
        }
        if let Ok(res_dir) = handle.path().resource_dir() {
            let nested = clean_native_path(res_dir).join("resources").join(rel);
            if matches_check(&nested) {
                return Some(nested);
            }
        }
    }

    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            let sibling = clean_native_path(parent.to_path_buf()).join(rel);
            if matches_check(&sibling) {
                return Some(sibling);
            }
        }
    }

    let dev_path = clean_native_path(Path::new(env!("CARGO_MANIFEST_DIR")).to_path_buf())
        .join("resources")
        .join(rel);
    if matches_check(&dev_path) {
        return Some(dev_path);
    }

    None
}

/// Resolves a bundled resource or falls back to the expected dev path under `src-tauri/resources/`.
pub fn resolve_bundled_resource_or_dev(
    app: Option<&AppHandle>,
    rel: &Path,
    check_rel: Option<&Path>,
) -> PathBuf {
    resolve_bundled_resource(app, rel, check_rel).unwrap_or_else(|| {
        clean_native_path(Path::new(env!("CARGO_MANIFEST_DIR")).to_path_buf())
            .join("resources")
            .join(rel)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_windows_verbatim_drive_prefix() {
        let p = PathBuf::from(r"\\?\C:\Users\Talib\AppData\Local\Solstice\engines\realesrgan\models");
        assert_eq!(
            clean_native_path(p),
            PathBuf::from(r"C:\Users\Talib\AppData\Local\Solstice\engines\realesrgan\models")
        );
    }

    #[test]
    fn strips_windows_verbatim_unc_prefix() {
        let p = PathBuf::from(r"\\?\UNC\server\share\Solstice\engines");
        assert_eq!(
            clean_native_path(p),
            PathBuf::from(r"\\server\share\Solstice\engines")
        );
    }

    #[test]
    fn preserves_regular_windows_and_unix_paths() {
        let win = PathBuf::from(r"C:\Users\Talib\Solstice");
        assert_eq!(clean_native_path(win.clone()), win);

        let unix = PathBuf::from("/home/user/Solstice/engines/realesrgan");
        assert_eq!(clean_native_path(unix.clone()), unix);

        let vol = PathBuf::from(r"\\?\Volume{1234}\foo");
        assert_eq!(clean_native_path(vol.clone()), vol);
    }
}
