#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import {
  copyDirRecursive,
  downloadFile,
  extractArchive,
  finalizeUnixPermissions,
  isMacTarget,
  isWindowsTarget,
  normalizeTargetKey,
  parseTargetArg,
} from './engine-helpers.mjs';
import {
  setupOnnxRuntime,
  setupRealEsrgan,
  setupWaifu2x,
} from './setup-photo-ai-engines.mjs';

const QPDF_VERSION = '12.4.3';
const TESSERACT_TAG = 'v5.5.3_5';
const TESSERACT_VER = '5.5.3_5';
const PDFIUM_BUILD = '8179';
const DEJAVU_VER = '2.37';
const FFMPEG_TAG = 'b6.1.1';
const YTDLP_TAG = '2026.12.12';
const GALLERYDL_TAG = 'v1.31.10';
const BUNDLED_FONT_FILES = [
  'DejaVuSans.ttf',
  'DejaVuSans-Bold.ttf',
  'DejaVuSans-Oblique.ttf',
  'DejaVuSans-BoldOblique.ttf',
  'DejaVuSerif.ttf',
  'DejaVuSerif-Bold.ttf',
  'DejaVuSerif-Italic.ttf',
  'DejaVuSerif-BoldItalic.ttf',
  'DejaVuSansMono.ttf',
  'DejaVuSansMono-Bold.ttf',
];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ENGINES_DIR = path.join(ROOT_DIR, 'src-tauri', 'resources', 'engines');
const FORCE = process.argv.includes('--force');

function resolveQpdfAsset(key) {
  const map = {
    'aarch64-apple-darwin': `qpdf-${QPDF_VERSION}-bin-macos-arm64.zip`,
    'darwin-arm64': `qpdf-${QPDF_VERSION}-bin-macos-arm64.zip`,
    'x86_64-apple-darwin': `qpdf-${QPDF_VERSION}-bin-macos-x86_64.zip`,
    'darwin-x64': `qpdf-${QPDF_VERSION}-bin-macos-x86_64.zip`,
    'x86_64-pc-windows-msvc': `qpdf-${QPDF_VERSION}-msvc64.zip`,
    'win32-x64': `qpdf-${QPDF_VERSION}-msvc64.zip`,
    'aarch64-pc-windows-msvc': `qpdf-${QPDF_VERSION}-msvc-arm64.zip`,
    'win32-arm64': `qpdf-${QPDF_VERSION}-msvc-arm64.zip`,
    'x86_64-unknown-linux-gnu': `qpdf-${QPDF_VERSION}-bin-linux-x86_64.zip`,
    'linux-x64': `qpdf-${QPDF_VERSION}-bin-linux-x86_64.zip`,
    'aarch64-unknown-linux-gnu': `qpdf-${QPDF_VERSION}-bin-linux-aarch64.zip`,
    'linux-arm64': `qpdf-${QPDF_VERSION}-bin-linux-aarch64.zip`,
  };
  if (!map[key]) throw new Error(`Unsupported platform for QPDF: ${key}`);
  return map[key];
}

function resolveTesseractAsset(key) {
  const map = {
    'aarch64-apple-darwin': `tesseract-${TESSERACT_VER}-arm64-osx-portable.tar.gz`,
    'darwin-arm64': `tesseract-${TESSERACT_VER}-arm64-osx-portable.tar.gz`,
    'x86_64-apple-darwin': `tesseract-${TESSERACT_VER}-x64-osx-portable.tar.gz`,
    'darwin-x64': `tesseract-${TESSERACT_VER}-x64-osx-portable.tar.gz`,
    'x86_64-pc-windows-msvc': `tesseract-${TESSERACT_VER}-x64-windows-static.tar.gz`,
    'win32-x64': `tesseract-${TESSERACT_VER}-x64-windows-static.tar.gz`,
    'aarch64-pc-windows-msvc': `tesseract-${TESSERACT_VER}-x64-windows-static.tar.gz`,
    'win32-arm64': `tesseract-${TESSERACT_VER}-x64-windows-static.tar.gz`,
    'x86_64-unknown-linux-gnu': `tesseract-${TESSERACT_VER}-x64-linux-portable.tar.gz`,
    'linux-x64': `tesseract-${TESSERACT_VER}-x64-linux-portable.tar.gz`,
    'aarch64-unknown-linux-gnu': `tesseract-${TESSERACT_VER}-arm64-linux-portable.tar.gz`,
    'linux-arm64': `tesseract-${TESSERACT_VER}-arm64-linux-portable.tar.gz`,
  };
  if (!map[key]) throw new Error(`Unsupported platform for Tesseract: ${key}`);
  return map[key];
}

function resolvePdfiumAsset(key) {
  const map = {
    'aarch64-apple-darwin': { asset: 'pdfium-mac-arm64.tgz', libPath: 'lib/libpdfium.dylib', libName: 'libpdfium.dylib' },
    'darwin-arm64': { asset: 'pdfium-mac-arm64.tgz', libPath: 'lib/libpdfium.dylib', libName: 'libpdfium.dylib' },
    'x86_64-apple-darwin': { asset: 'pdfium-mac-x64.tgz', libPath: 'lib/libpdfium.dylib', libName: 'libpdfium.dylib' },
    'darwin-x64': { asset: 'pdfium-mac-x64.tgz', libPath: 'lib/libpdfium.dylib', libName: 'libpdfium.dylib' },
    'x86_64-pc-windows-msvc': { asset: 'pdfium-win-x64.tgz', libPath: 'bin/pdfium.dll', libName: 'pdfium.dll' },
    'win32-x64': { asset: 'pdfium-win-x64.tgz', libPath: 'bin/pdfium.dll', libName: 'pdfium.dll' },
    'aarch64-pc-windows-msvc': { asset: 'pdfium-win-arm64.tgz', libPath: 'bin/pdfium.dll', libName: 'pdfium.dll' },
    'win32-arm64': { asset: 'pdfium-win-arm64.tgz', libPath: 'bin/pdfium.dll', libName: 'pdfium.dll' },
    'x86_64-unknown-linux-gnu': { asset: 'pdfium-linux-x64.tgz', libPath: 'lib/libpdfium.so', libName: 'libpdfium.so' },
    'linux-x64': { asset: 'pdfium-linux-x64.tgz', libPath: 'lib/libpdfium.so', libName: 'libpdfium.so' },
    'aarch64-unknown-linux-gnu': { asset: 'pdfium-linux-arm64.tgz', libPath: 'lib/libpdfium.so', libName: 'libpdfium.so' },
    'linux-arm64': { asset: 'pdfium-linux-arm64.tgz', libPath: 'lib/libpdfium.so', libName: 'libpdfium.so' },
  };
  if (!map[key]) throw new Error(`Unsupported platform for PDFium: ${key}`);
  return map[key];
}

async function setupQpdf(key) {
  const dir = path.join(ENGINES_DIR, 'qpdf');
  const marker = path.join(dir, '.qpdf-version');
  const expected = `${QPDF_VERSION}:${key}`;
  const binName = isWindowsTarget(key) ? 'qpdf.exe' : 'qpdf';
  if (!FORCE && fs.existsSync(marker) && fs.existsSync(path.join(dir, 'bin', binName)) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] QPDF ${expected} already ready.`);
    return;
  }

  const asset = resolveQpdfAsset(key);
  const tmpDir = path.join(ENGINES_DIR, '.tmp-qpdf');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const zipPath = path.join(tmpDir, asset);
    console.log(`[engines] Downloading QPDF v${QPDF_VERSION} (${key})...`);
    await downloadFile(`https://github.com/qpdf/qpdf/releases/download/v${QPDF_VERSION}/${asset}`, zipPath);
    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(zipPath, extractDir);

    let root = extractDir;
    if (!fs.existsSync(path.join(root, 'bin'))) {
      const sub = fs.readdirSync(extractDir, { withFileTypes: true }).find((d) => d.isDirectory() && fs.existsSync(path.join(extractDir, d.name, 'bin')));
      if (!sub) throw new Error(`Unexpected QPDF layout in ${asset}`);
      root = path.join(extractDir, sub.name);
    }

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    copyDirRecursive(path.join(root, 'bin'), path.join(dir, 'bin'));
    if (fs.existsSync(path.join(root, 'lib'))) copyDirRecursive(path.join(root, 'lib'), path.join(dir, 'lib'));
    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed QPDF ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function setupTesseract(key) {
  const dir = path.join(ENGINES_DIR, 'tesseract');
  const marker = path.join(dir, '.tesseract-version');
  const expected = `${TESSERACT_TAG}:${key}`;
  const binName = isWindowsTarget(key) ? 'tesseract.exe' : 'tesseract';
  const engData = path.join(dir, 'tessdata', 'eng.traineddata');
  const pdfTtf = path.join(dir, 'tessdata', 'pdf.ttf');

  if (!FORCE && fs.existsSync(marker) && fs.existsSync(path.join(dir, 'bin', binName)) && fs.existsSync(engData) && fs.existsSync(pdfTtf) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] Tesseract ${expected} already ready.`);
    return;
  }

  const asset = resolveTesseractAsset(key);
  const tmpDir = path.join(ENGINES_DIR, '.tmp-tesseract');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const archivePath = path.join(tmpDir, asset);
    console.log(`[engines] Downloading Tesseract ${TESSERACT_TAG} (${key})...`);
    await downloadFile(`https://github.com/mikhailgarber/tesseract-portable/releases/download/${TESSERACT_TAG}/${asset}`, archivePath);
    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(archivePath, extractDir);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'tessdata'), { recursive: true });
    copyDirRecursive(path.join(extractDir, 'bin'), path.join(dir, 'bin'));
    if (fs.existsSync(path.join(extractDir, 'LICENSES'))) copyDirRecursive(path.join(extractDir, 'LICENSES'), path.join(dir, 'LICENSES'));
    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));

    console.log('[engines] Downloading English OCR model (tessdata_fast/eng.traineddata)...');
    await downloadFile('https://github.com/tesseract-ocr/tessdata_fast/raw/main/eng.traineddata', engData);
    await downloadFile('https://github.com/tesseract-ocr/tesseract/raw/main/tessdata/pdf.ttf', pdfTtf);
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed Tesseract ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function setupPdfium(key) {
  const dir = path.join(ENGINES_DIR, 'pdfium');
  const marker = path.join(dir, '.pdfium-version');
  const expected = `${PDFIUM_BUILD}:${key}`;
  const { asset, libPath, libName } = resolvePdfiumAsset(key);

  if (!FORCE && fs.existsSync(marker) && fs.existsSync(path.join(dir, libName)) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] PDFium ${expected} already ready.`);
    return;
  }

  const tmpDir = path.join(ENGINES_DIR, '.tmp-pdfium');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const archivePath = path.join(tmpDir, asset);
    console.log(`[engines] Downloading PDFium chromium/${PDFIUM_BUILD} (${key})...`);
    await downloadFile(`https://github.com/bblanchon/pdfium-binaries/releases/download/chromium/${PDFIUM_BUILD}/${asset}`, archivePath);
    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(archivePath, extractDir);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(extractDir, libPath), path.join(dir, libName));
    if (fs.existsSync(path.join(extractDir, 'LICENSE'))) fs.copyFileSync(path.join(extractDir, 'LICENSE'), path.join(dir, 'LICENSE'));
    if (isMacTarget(key) && process.platform === 'darwin') finalizeUnixPermissions(dir);
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed PDFium ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function setupFonts() {
  const dir = path.join(ENGINES_DIR, 'fonts');
  const marker = path.join(dir, '.fonts-version');
  const expected = `dejavu-${DEJAVU_VER}`;
  const allPresent = BUNDLED_FONT_FILES.every((f) => fs.existsSync(path.join(dir, f)));

  if (!FORCE && fs.existsSync(marker) && allPresent && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] Unicode fonts (${expected}) already ready.`);
    return;
  }

  const tmpDir = path.join(ENGINES_DIR, '.tmp-fonts');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const zipName = `dejavu-fonts-ttf-${DEJAVU_VER}.zip`;
    const zipPath = path.join(tmpDir, zipName);
    console.log(`[engines] Downloading Unicode PDF fonts (DejaVu ${DEJAVU_VER})...`);
    await downloadFile(
      `https://github.com/dejavu-fonts/dejavu-fonts/releases/download/version_${DEJAVU_VER.replace('.', '_')}/${zipName}`,
      zipPath
    );
    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(zipPath, extractDir);

    const ttfDir = path.join(extractDir, `dejavu-fonts-ttf-${DEJAVU_VER}`, 'ttf');
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const file of BUNDLED_FONT_FILES) {
      const src = path.join(ttfDir, file);
      if (!fs.existsSync(src)) throw new Error(`Missing expected font ${file} in DejaVu archive`);
      fs.copyFileSync(src, path.join(dir, file));
    }
    const licenseSrc = path.join(extractDir, `dejavu-fonts-ttf-${DEJAVU_VER}`, 'LICENSE');
    if (fs.existsSync(licenseSrc)) fs.copyFileSync(licenseSrc, path.join(dir, 'LICENSE'));
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed ${BUNDLED_FONT_FILES.length} Unicode TrueType fonts (${expected})`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function resolveFfmpegAsset(key) {
  const map = {
    'aarch64-apple-darwin': { asset: 'ffmpeg-darwin-arm64.gz', license: 'darwin-arm64.LICENSE' },
    'darwin-arm64': { asset: 'ffmpeg-darwin-arm64.gz', license: 'darwin-arm64.LICENSE' },
    'x86_64-apple-darwin': { asset: 'ffmpeg-darwin-x64.gz', license: 'darwin-x64.LICENSE' },
    'darwin-x64': { asset: 'ffmpeg-darwin-x64.gz', license: 'darwin-x64.LICENSE' },
    'x86_64-pc-windows-msvc': { asset: 'ffmpeg-win32-x64.gz', license: 'win32-x64.LICENSE' },
    'win32-x64': { asset: 'ffmpeg-win32-x64.gz', license: 'win32-x64.LICENSE' },
    'aarch64-pc-windows-msvc': { asset: 'ffmpeg-win32-x64.gz', license: 'win32-x64.LICENSE' },
    'win32-arm64': { asset: 'ffmpeg-win32-x64.gz', license: 'win32-x64.LICENSE' },
    'x86_64-unknown-linux-gnu': { asset: 'ffmpeg-linux-x64.gz', license: 'linux-x64.LICENSE' },
    'linux-x64': { asset: 'ffmpeg-linux-x64.gz', license: 'linux-x64.LICENSE' },
    'aarch64-unknown-linux-gnu': { asset: 'ffmpeg-linux-arm64.gz', license: 'linux-arm64.LICENSE' },
    'linux-arm64': { asset: 'ffmpeg-linux-arm64.gz', license: 'linux-arm64.LICENSE' },
  };
  if (!map[key]) throw new Error(`Unsupported platform for FFmpeg: ${key}`);
  return map[key];
}

async function setupFfmpeg(key) {
  const dir = path.join(ENGINES_DIR, 'ffmpeg');
  const marker = path.join(dir, '.ffmpeg-version');
  const expected = `${FFMPEG_TAG}:${key}`;
  const binName = isWindowsTarget(key) ? 'ffmpeg.exe' : 'ffmpeg';
  const binPath = path.join(dir, 'bin', binName);

  if (!FORCE && fs.existsSync(marker) && fs.existsSync(binPath) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] FFmpeg ${expected} already ready.`);
    return;
  }

  const { asset, license } = resolveFfmpegAsset(key);
  const tmpDir = path.join(ENGINES_DIR, '.tmp-ffmpeg');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const gzPath = path.join(tmpDir, asset);
    const baseUrl = `https://github.com/eugeneware/ffmpeg-static/releases/download/${FFMPEG_TAG}`;
    console.log(`[engines] Downloading FFmpeg ${FFMPEG_TAG} (${key})...`);
    await downloadFile(`${baseUrl}/${asset}`, gzPath);

    const rawBin = gunzipSync(fs.readFileSync(gzPath));
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.writeFileSync(binPath, rawBin);
    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));

    try {
      await downloadFile(`${baseUrl}/${license}`, path.join(dir, 'LICENSE'));
    } catch {
      // Optional license fetch failure should not block binary setup
    }
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed FFmpeg ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function resolveYtdlpAsset(key) {
  const map = {
    'aarch64-apple-darwin': 'yt-dlp_macos',
    'darwin-arm64': 'yt-dlp_macos',
    'x86_64-apple-darwin': 'yt-dlp_macos',
    'darwin-x64': 'yt-dlp_macos',
    'x86_64-pc-windows-msvc': 'yt-dlp.exe',
    'win32-x64': 'yt-dlp.exe',
    'aarch64-pc-windows-msvc': 'yt-dlp.exe',
    'win32-arm64': 'yt-dlp.exe',
    'x86_64-unknown-linux-gnu': 'yt-dlp_linux',
    'linux-x64': 'yt-dlp_linux',
    'aarch64-unknown-linux-gnu': 'yt-dlp_linux_aarch64',
    'linux-arm64': 'yt-dlp_linux_aarch64',
  };
  if (!map[key]) throw new Error(`Unsupported platform for yt-dlp: ${key}`);
  return map[key];
}

async function setupYtdlp(key) {
  const dir = path.join(ENGINES_DIR, 'yt-dlp');
  const marker = path.join(dir, '.ytdlp-version');
  const expected = `${YTDLP_TAG}:${key}`;
  const binName = isWindowsTarget(key) ? 'yt-dlp.exe' : 'yt-dlp';
  const binPath = path.join(dir, 'bin', binName);

  if (!FORCE && fs.existsSync(marker) && fs.existsSync(binPath) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] yt-dlp ${expected} already ready.`);
    return;
  }

  const asset = resolveYtdlpAsset(key);
  const tmpDir = path.join(ENGINES_DIR, '.tmp-ytdlp');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const dlPath = path.join(tmpDir, asset);
    const url = `https://github.com/yt-dlp/yt-dlp/releases/download/${YTDLP_TAG}/${asset}`;
    console.log(`[engines] Downloading yt-dlp ${YTDLP_TAG} (${key})...`);
    await downloadFile(url, dlPath);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.copyFileSync(dlPath, binPath);
    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed yt-dlp ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function resolveGalleryDlAsset(key) {
  const map = {
    'x86_64-pc-windows-msvc': 'gallery-dl.exe',
    'win32-x64': 'gallery-dl.exe',
    'aarch64-pc-windows-msvc': 'gallery-dl.exe',
    'win32-arm64': 'gallery-dl.exe',
    'x86_64-unknown-linux-gnu': 'gallery-dl.bin',
    'linux-x64': 'gallery-dl.bin',
  };
  return map[key] || null;
}

async function setupGalleryDl(key) {
  const asset = resolveGalleryDlAsset(key);
  if (!asset) {
    console.log(`[engines] No standalone gallery-dl binary for ${key}; falling back to system gallery-dl if installed.`);
    return;
  }

  const dir = path.join(ENGINES_DIR, 'gallery-dl');
  const marker = path.join(dir, '.gallerydl-version');
  const expected = `${GALLERYDL_TAG}:${key}`;
  const binName = isWindowsTarget(key) ? 'gallery-dl.exe' : 'gallery-dl';
  const binPath = path.join(dir, 'bin', binName);

  if (!FORCE && fs.existsSync(marker) && fs.existsSync(binPath) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] gallery-dl ${expected} already ready.`);
    return;
  }

  const tmpDir = path.join(ENGINES_DIR, '.tmp-gallerydl');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const dlPath = path.join(tmpDir, asset);
    const url = `https://github.com/mikf/gallery-dl/releases/download/${GALLERYDL_TAG}/${asset}`;
    console.log(`[engines] Downloading gallery-dl ${GALLERYDL_TAG} (${key})...`);
    await downloadFile(url, dlPath);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.copyFileSync(dlPath, binPath);
    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed gallery-dl ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const key = normalizeTargetKey(parseTargetArg());
  await setupQpdf(key);
  await setupTesseract(key);
  await setupPdfium(key);
  await setupFonts();
  await setupFfmpeg(key);
  await setupYtdlp(key);
  await setupGalleryDl(key);
  await setupWaifu2x(ENGINES_DIR, key, FORCE);
  await setupRealEsrgan(ENGINES_DIR, key, FORCE);
  await setupOnnxRuntime(ENGINES_DIR, key, FORCE);
}

main().catch((err) => {
  console.error('[engines] Setup failed:', err);
  process.exit(1);
});
