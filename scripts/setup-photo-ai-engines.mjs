import fs from 'node:fs';
import path from 'node:path';
import {
  copyDirRecursive,
  downloadFile,
  extractArchive,
  finalizeUnixPermissions,
  isMacTarget,
  isWindowsTarget,
} from './engine-helpers.mjs';

const WAIFU2X_TAG = '20250915';
const REALESRGAN_TAG = 'v0.2.5.0';
const REALESRGAN_BUILD = '20220424';
const ONNXRUNTIME_VER = '1.23.2';

function findFileRecursive(dir, predicate) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFileRecursive(full, predicate);
      if (found) return found;
    } else if (predicate(entry.name, full)) {
      return full;
    }
  }
  return null;
}

function findDirRecursive(dir, targetName) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name === targetName) return full;
    const nested = findDirRecursive(full, targetName);
    if (nested) return nested;
  }
  return null;
}

function resolveWaifu2xAsset(key) {
  if (isWindowsTarget(key)) return `waifu2x-ncnn-vulkan-${WAIFU2X_TAG}-windows.zip`;
  if (isMacTarget(key)) return `waifu2x-ncnn-vulkan-${WAIFU2X_TAG}-macos.zip`;
  if (key.includes('linux')) return `waifu2x-ncnn-vulkan-${WAIFU2X_TAG}-linux.zip`;
  throw new Error(`Unsupported platform for Waifu2x: ${key}`);
}

function resolveRealEsrganAsset(key) {
  if (isWindowsTarget(key)) return `realesrgan-ncnn-vulkan-${REALESRGAN_BUILD}-windows.zip`;
  if (isMacTarget(key)) return `realesrgan-ncnn-vulkan-${REALESRGAN_BUILD}-macos.zip`;
  if (key.includes('linux')) return `realesrgan-ncnn-vulkan-${REALESRGAN_BUILD}-ubuntu.zip`;
  throw new Error(`Unsupported platform for Real-ESRGAN: ${key}`);
}

function resolveOnnxRuntimeAsset(key) {
  const map = {
    'aarch64-apple-darwin': { asset: `onnxruntime-osx-arm64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.dylib' },
    'darwin-arm64': { asset: `onnxruntime-osx-arm64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.dylib' },
    'x86_64-apple-darwin': { asset: `onnxruntime-osx-x86_64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.dylib' },
    'darwin-x64': { asset: `onnxruntime-osx-x86_64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.dylib' },
    'x86_64-pc-windows-msvc': { asset: `onnxruntime-win-x64-${ONNXRUNTIME_VER}.zip`, libName: 'onnxruntime.dll' },
    'win32-x64': { asset: `onnxruntime-win-x64-${ONNXRUNTIME_VER}.zip`, libName: 'onnxruntime.dll' },
    'aarch64-pc-windows-msvc': { asset: `onnxruntime-win-arm64-${ONNXRUNTIME_VER}.zip`, libName: 'onnxruntime.dll' },
    'win32-arm64': { asset: `onnxruntime-win-arm64-${ONNXRUNTIME_VER}.zip`, libName: 'onnxruntime.dll' },
    'x86_64-unknown-linux-gnu': { asset: `onnxruntime-linux-x64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.so' },
    'linux-x64': { asset: `onnxruntime-linux-x64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.so' },
    'aarch64-unknown-linux-gnu': { asset: `onnxruntime-linux-aarch64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.so' },
    'linux-arm64': { asset: `onnxruntime-linux-aarch64-${ONNXRUNTIME_VER}.tgz`, libName: 'libonnxruntime.so' },
  };
  if (!map[key]) throw new Error(`Unsupported platform for ONNX Runtime: ${key}`);
  return map[key];
}

export async function setupWaifu2x(enginesDir, key, force) {
  const dir = path.join(enginesDir, 'waifu2x');
  const marker = path.join(dir, '.waifu2x-version');
  const expected = `${WAIFU2X_TAG}:${key}`;
  const binName = isWindowsTarget(key) ? 'waifu2x-ncnn-vulkan.exe' : 'waifu2x-ncnn-vulkan';
  const binPath = path.join(dir, 'bin', binName);

  if (!force && fs.existsSync(marker) && fs.existsSync(binPath) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] Waifu2x ${expected} already ready.`);
    return;
  }

  const asset = resolveWaifu2xAsset(key);
  const tmpDir = path.join(enginesDir, '.tmp-waifu2x');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const zipPath = path.join(tmpDir, asset);
    const url = `https://github.com/nihui/waifu2x-ncnn-vulkan/releases/download/${WAIFU2X_TAG}/${asset}`;
    console.log(`[engines] Downloading Waifu2x ${WAIFU2X_TAG} (${key})...`);
    await downloadFile(url, zipPath);

    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(zipPath, extractDir);

    const foundBin = findFileRecursive(extractDir, (name) => name === binName);
    if (!foundBin) throw new Error(`Could not locate ${binName} inside ${asset}`);
    const rootDir = path.dirname(foundBin);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.copyFileSync(foundBin, binPath);

    // Copy any companion dynamic libraries alongside the binary (e.g. vcomp140.dll / libMoltenVK)
    for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
      if (entry.isFile() && /\.(dll|dylib|so(\..*)?)$/i.test(entry.name)) {
        fs.copyFileSync(path.join(rootDir, entry.name), path.join(dir, 'bin', entry.name));
      }
    }

    // Keep anime/illustration (cunet) + upconv photo & anime models
    const modelDirs = ['models-cunet', 'models-upconv_7_anime_style_art_rgb', 'models-upconv_7_photo'];
    for (const mName of modelDirs) {
      const mSrc = findDirRecursive(rootDir, mName);
      if (mSrc) {
        copyDirRecursive(mSrc, path.join(dir, mName));
      }
    }

    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed Waifu2x ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function setupRealEsrgan(enginesDir, key, force) {
  const dir = path.join(enginesDir, 'realesrgan');
  const marker = path.join(dir, '.realesrgan-version');
  const expected = `${REALESRGAN_BUILD}:${key}`;
  const binName = isWindowsTarget(key) ? 'realesrgan-ncnn-vulkan.exe' : 'realesrgan-ncnn-vulkan';
  const binPath = path.join(dir, 'bin', binName);

  if (!force && fs.existsSync(marker) && fs.existsSync(binPath) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] Real-ESRGAN ${expected} already ready.`);
    return;
  }

  const asset = resolveRealEsrganAsset(key);
  const tmpDir = path.join(enginesDir, '.tmp-realesrgan');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const zipPath = path.join(tmpDir, asset);
    const url = `https://github.com/xinntao/Real-ESRGAN/releases/download/${REALESRGAN_TAG}/${asset}`;
    console.log(`[engines] Downloading Real-ESRGAN ${REALESRGAN_BUILD} (${key})...`);
    await downloadFile(url, zipPath);

    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(zipPath, extractDir);

    const foundBin = findFileRecursive(extractDir, (name) => name === binName);
    if (!foundBin) throw new Error(`Could not locate ${binName} inside ${asset}`);
    const rootDir = path.dirname(foundBin);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'models'), { recursive: true });
    fs.copyFileSync(foundBin, binPath);

    for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
      if (entry.isFile() && /\.(dll|dylib|so(\..*)?)$/i.test(entry.name)) {
        fs.copyFileSync(path.join(rootDir, entry.name), path.join(dir, 'bin', entry.name));
      }
    }

    // Keep only the photo & anime image models (skip animevideo models to keep installer lean)
    const modelsSrc = findDirRecursive(extractDir, 'models');
    if (!modelsSrc) throw new Error(`Could not locate models/ inside ${asset}`);
    const keepPrefixes = ['realesrgan-x4plus.', 'realesrgan-x4plus-anime.'];
    for (const entry of fs.readdirSync(modelsSrc, { withFileTypes: true })) {
      if (entry.isFile() && keepPrefixes.some((p) => entry.name.startsWith(p))) {
        fs.copyFileSync(path.join(modelsSrc, entry.name), path.join(dir, 'models', entry.name));
      }
    }

    if (!isWindowsTarget(key)) finalizeUnixPermissions(path.join(dir, 'bin'));
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed Real-ESRGAN ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function setupOnnxRuntime(enginesDir, key, force) {
  const { asset, libName } = resolveOnnxRuntimeAsset(key);
  const dir = path.join(enginesDir, 'onnxruntime');
  const marker = path.join(dir, '.onnxruntime-version');
  const expected = `${ONNXRUNTIME_VER}:${key}`;
  const libPath = path.join(dir, libName);

  if (!force && fs.existsSync(marker) && fs.existsSync(libPath) && fs.readFileSync(marker, 'utf8').trim() === expected) {
    console.log(`[engines] ONNX Runtime ${expected} already ready.`);
    return;
  }

  const tmpDir = path.join(enginesDir, '.tmp-onnxruntime');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const archivePath = path.join(tmpDir, asset);
    const url = `https://github.com/microsoft/onnxruntime/releases/download/v${ONNXRUNTIME_VER}/${asset}`;
    console.log(`[engines] Downloading ONNX Runtime v${ONNXRUNTIME_VER} (${key})...`);
    await downloadFile(url, archivePath);

    const extractDir = path.join(tmpDir, 'extracted');
    extractArchive(archivePath, extractDir);

    const libDir = findDirRecursive(extractDir, 'lib');
    if (!libDir) throw new Error(`Could not locate lib/ inside ${asset}`);

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });

    // Copy runtime shared library (resolving symlinks into canonical libName so Tauri bundling stays clean)
    const libEntries = fs.readdirSync(libDir);
    const mainFile = libEntries.find((f) => {
      if (isWindowsTarget(key)) return f.toLowerCase() === 'onnxruntime.dll';
      if (isMacTarget(key)) return /^libonnxruntime\.\d+.*\.dylib$/.test(f) || f === 'libonnxruntime.dylib';
      return /^libonnxruntime\.so\.\d+/.test(f) || f === 'libonnxruntime.so';
    });
    if (!mainFile) throw new Error(`Could not locate ${libName} inside ${libDir}`);

    const resolvedSrc = fs.realpathSync(path.join(libDir, mainFile));
    fs.copyFileSync(resolvedSrc, libPath);

    // Also copy providers_shared if present alongside onnxruntime
    for (const f of libEntries) {
      if (/onnxruntime_providers_shared\.(dll|dylib|so)$/i.test(f)) {
        const src = fs.realpathSync(path.join(libDir, f));
        fs.copyFileSync(src, path.join(dir, f));
      }
    }

    if (!isWindowsTarget(key)) finalizeUnixPermissions(dir);
    fs.writeFileSync(marker, `${expected}\n`, 'utf8');
    console.log(`[engines] Installed ONNX Runtime ${expected}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
