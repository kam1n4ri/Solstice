import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function parseTargetArg() {
  const idx = process.argv.indexOf('--target');
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  return '';
}

export function normalizeTargetKey(targetTriple) {
  if (targetTriple) return targetTriple;
  return `${process.platform}-${process.arch}`;
}

export function isWindowsTarget(key) {
  return key.includes('windows') || key.startsWith('win32-');
}

export function isMacTarget(key) {
  return key.includes('apple-darwin') || key.startsWith('darwin-');
}

export function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isSymbolicLink()) {
      fs.symlinkSync(fs.readlinkSync(srcPath), destPath);
    } else if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function extractArchive(archivePath, extractDir) {
  fs.mkdirSync(extractDir, { recursive: true });
  if (archivePath.endsWith('.zip')) {
    if (process.platform === 'win32') {
      execFileSync(
        'powershell',
        ['-NoProfile', '-Command', `Expand-Archive -Path '${archivePath}' -DestinationPath '${extractDir}' -Force`],
        { stdio: 'inherit' }
      );
    } else {
      execFileSync('unzip', ['-q', '-o', archivePath, '-d', extractDir], { stdio: 'inherit' });
    }
    return;
  }
  const archiveDir = path.dirname(archivePath);
  const relArchive = path.basename(archivePath);
  const relExtract = path.relative(archiveDir, extractDir) || '.';
  const winSystemTar = 'C:\\Windows\\System32\\tar.exe';
  const tarCmd = process.platform === 'win32' && fs.existsSync(winSystemTar) ? winSystemTar : 'tar';
  execFileSync(tarCmd, ['-xzf', relArchive, '-C', relExtract], {
    cwd: archiveDir,
    stdio: 'inherit',
  });
}

export async function downloadFile(url, destPath) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buffer);
}

export function finalizeUnixPermissions(dir) {
  if (process.platform === 'win32') return;
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file);
      if (!fs.lstatSync(full).isSymbolicLink()) {
        fs.chmodSync(full, 0o755);
      }
    }
  }
  if (process.platform === 'darwin') {
    try {
      execFileSync('xattr', ['-cr', dir], { stdio: 'ignore' });
    } catch {
      // Ignore if xattr is unavailable
    }
  }
}
