#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

const QPDF_VERSION = '12.4.3';
const TESSERACT_TAG = 'v5.5.3_5';
const TESSERACT_VER = '5.5.3_5';
const PDFIUM_BUILD = '8179';
const DEJAVU_VER = '2.37';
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

async function main() {
  const key = normalizeTargetKey(parseTargetArg());
  await setupQpdf(key);
  await setupTesseract(key);
  await setupPdfium(key);
  await setupFonts();
}

main().catch((err) => {
  console.error('[engines] Setup failed:', err);
  process.exit(1);
});
