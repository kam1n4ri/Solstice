import { check, Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';

export type { Update };

export interface InAppUpdateCheck {
  update: Update | null;
  version?: string;
}

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Checks the signed Tauri updater endpoint (`latest.json`).
 * Returns `update: null` quietly when running outside Tauri or when
 * no signed manifest is available yet, so the UI falls back smoothly.
 */
export async function checkInAppUpdate(): Promise<InAppUpdateCheck> {
  if (!isTauriEnvironment()) {
    return { update: null };
  }

  try {
    const update = await check({ timeout: 10_000 });
    if (!update) return { update: null };
    return {
      update,
      version: update.version.startsWith('v') ? update.version : `v${update.version}`,
    };
  } catch {
    return { update: null };
  }
}

/** Downloads and installs a signed update, reporting percentage (0-100). */
export async function installInAppUpdate(
  update: Update,
  onProgress: (percent: number | null) => void
): Promise<void> {
  let contentLength = 0;
  let downloaded = 0;

  await update.downloadAndInstall((event) => {
    if (event.event === 'Started') {
      contentLength = event.data.contentLength ?? 0;
      downloaded = 0;
      onProgress(contentLength > 0 ? 0 : null);
    } else if (event.event === 'Progress') {
      downloaded += event.data.chunkLength;
      if (contentLength > 0) {
        onProgress(Math.min(100, Math.round((downloaded / contentLength) * 100)));
      }
    } else if (event.event === 'Finished') {
      onProgress(100);
    }
  });
}

/** Restarts Solstice so the installed update takes effect. */
export async function restartAfterUpdate(): Promise<void> {
  if (!isTauriEnvironment()) return;
  await relaunch();
}
