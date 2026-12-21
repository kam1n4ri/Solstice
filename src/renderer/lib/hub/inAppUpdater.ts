import { check, Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';

export type { Update };

export interface InAppUpdateCheck {
  update: Update | null;
  version?: string;
  error?: string;
}

const CHECK_TIMEOUT_MS = 25_000;
const RETRY_DELAY_MS = 700;

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function formatError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.trim()) return err.trim();
  return 'Could not reach the automatic update service';
}

/**
 * Checks the signed Tauri updater endpoint (`latest.json`) with one automatic retry.
 * Returns `error` if the check failed so the UI can avoid wiping a working update
 * or silently falling back without explaining why.
 */
export async function checkInAppUpdate(): Promise<InAppUpdateCheck> {
  if (!isTauriEnvironment()) {
    return { update: null };
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const update = await check({ timeout: CHECK_TIMEOUT_MS });
      if (!update) return { update: null };
      return {
        update,
        version: update.version.startsWith('v') ? update.version : `v${update.version}`,
      };
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
  }

  return { update: null, error: formatError(lastError) };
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
