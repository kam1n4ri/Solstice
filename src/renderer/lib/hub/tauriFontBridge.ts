import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { InstalledFont } from '@shared/types';
import { SolsticeAPI } from '@shared/types/api';

type FontExt = 'woff2' | 'woff' | 'ttf' | 'otf';

interface ExtractedFontAsset {
  url: string;
  ext: FontExt;
}

function normalizeExt(raw: string | undefined): FontExt {
  const lower = (raw || 'ttf').toLowerCase();
  if (lower === 'woff2' || lower === 'woff' || lower === 'ttf' || lower === 'otf') {
    return lower;
  }
  return 'ttf';
}

function matchesWeight(rawWeight: string | undefined, target: 400 | 700): 'exact' | 'range' | 'none' {
  if (!rawWeight) return target === 400 ? 'exact' : 'none';
  const clean = rawWeight.trim().toLowerCase();
  if (target === 400 && (clean === '400' || clean === 'normal')) return 'exact';
  if (target === 700 && (clean === '700' || clean === 'bold')) return 'exact';

  const nums = clean.split(/\s+/).map((part) => Number(part)).filter((n) => !Number.isNaN(n));
  if (nums.length === 1 && nums[0] === target) return 'exact';
  if (nums.length >= 2 && nums[0] <= target && nums[1] >= target) return 'range';
  return 'none';
}

/** Extracts regular and optional bold font binary URLs (.ttf, .woff2, .woff, .otf) from Google Fonts CSS. */
export function extractFontUrlsFromCss(
  css: string,
  name: string
): { regularUrl: string; regularExt: FontExt; boldUrl?: string; boldExt?: FontExt } {
  const extractFromBlocks = (blocks: string[]) => {
    let regular: ExtractedFontAsset | undefined;
    let regularFallback: ExtractedFontAsset | undefined;
    let bold: ExtractedFontAsset | undefined;
    let firstAny: ExtractedFontAsset | undefined;

    for (const block of blocks) {
      const urlMatch = block.match(/src:\s*url\(['"]?(https:\/\/[^'")\s]+\.(woff2|woff|ttf|otf))['"]?\)/i);
      if (!urlMatch?.[1]) continue;

      const asset: ExtractedFontAsset = {
        url: urlMatch[1],
        ext: normalizeExt(urlMatch[2]),
      };
      if (!firstAny) firstAny = asset;

      const weightMatch = block.match(/font-weight:\s*([^;}\n]+)/i);
      const rawWeight = weightMatch?.[1];

      const regMatch = matchesWeight(rawWeight, 400);
      if (regMatch === 'exact' && !regular) {
        regular = asset;
      } else if (regMatch === 'range' && !regularFallback) {
        regularFallback = asset;
      }

      const boldMatch = matchesWeight(rawWeight, 700);
      if ((boldMatch === 'exact' || boldMatch === 'range') && !bold) {
        bold = asset;
      }
    }

    return {
      regular: regular ?? regularFallback ?? firstAny,
      bold,
    };
  };

  const latinBlocks = Array.from(
    css.matchAll(/\/\*\s*latin\s*\*\/\s*(@font-face\s*\{[^}]*\})/gi),
    (m) => m[1]
  );
  const latinResult = extractFromBlocks(latinBlocks);
  let regular = latinResult.regular;
  let bold = latinResult.bold;

  if (!regular) {
    const allBlocks = Array.from(css.matchAll(/@font-face\s*\{[^}]*\}/gi), (m) => m[0]);
    const fallbackResult = extractFromBlocks(allBlocks);
    regular = fallbackResult.regular;
    if (!bold) bold = fallbackResult.bold;
  }

  if (!regular) {
    const bareMatch = css.match(/src:\s*url\(['"]?(https:\/\/[^'")\s]+\.(woff2|woff|ttf|otf))['"]?\)/i);
    if (bareMatch?.[1]) {
      regular = { url: bareMatch[1], ext: normalizeExt(bareMatch[2]) };
    } else {
      throw new Error(`Could not locate binary font package for ${name}`);
    }
  }

  if (bold && bold.url === regular.url) {
    bold = undefined;
  }

  return {
    regularUrl: regular.url,
    regularExt: regular.ext,
    boldUrl: bold?.url,
    boldExt: bold?.ext,
  };
}

export const tauriFontBridge: Partial<SolsticeAPI> = {
  getInstalledFonts: async (): Promise<InstalledFont[]> => {
    try {
      return await invoke<InstalledFont[]>('get_installed_fonts');
    } catch {
      return [];
    }
  },

  downloadGoogleFont: async ({
    name,
    category,
  }: {
    name: string;
    category?: string;
  }): Promise<{ success: boolean; font?: InstalledFont; error?: string }> => {
    try {
      const weightedUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name)}:wght@400;700&display=swap`;
      let res = await fetch(weightedUrl);

      if (!res.ok) {
        const singleWeightUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name)}&display=swap`;
        res = await fetch(singleWeightUrl);
      }

      if (!res.ok) {
        throw new Error(`Google Fonts service returned HTTP ${res.status}`);
      }

      const css = await res.text();
      const { regularUrl, regularExt, boldUrl, boldExt } = extractFontUrlsFromCss(css, name);

      const fontRes = await fetch(regularUrl);
      if (!fontRes.ok) {
        throw new Error(`Font binary download returned HTTP ${fontRes.status}`);
      }
      const fontBytes = new Uint8Array(await fontRes.arrayBuffer());
      if (fontBytes.byteLength === 0) {
        throw new Error(`Downloaded font binary for ${name} is empty`);
      }

      let boldBytes: Uint8Array | undefined;
      let boldFileName: string | undefined;
      const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'google-font';
      if (boldUrl && boldExt) {
        try {
          const boldRes = await fetch(boldUrl);
          if (boldRes.ok) {
            const candidate = new Uint8Array(await boldRes.arrayBuffer());
            if (candidate.byteLength > 0) {
              boldBytes = candidate;
              boldFileName = `${safeName}-bold.${boldExt}`;
            }
          }
        } catch {
          boldFileName = undefined;
        }
      }

      const fileName = `${safeName}.${regularExt}`;

      const fontRecord: InstalledFont = {
        id: name,
        name,
        category: (category as InstalledFont['category']) || 'sans-serif',
        fileName,
        boldFileName,
        source: 'google',
        dateAdded: Date.now(),
      };

      const saved = await invoke<InstalledFont>('save_installed_font', {
        font: fontRecord,
        data: Array.from(fontBytes),
        boldData: boldBytes ? Array.from(boldBytes) : null,
      });

      return { success: true, font: saved };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  },

  importLocalFont: async (): Promise<{
    success: boolean;
    font?: InstalledFont;
    canceled?: boolean;
    error?: string;
  }> => {
    try {
      return await invoke<any>('import_local_font');
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  },

  deleteInstalledFont: async (fontId: string): Promise<{ success: boolean; error?: string }> => {
    try {
      await invoke('delete_installed_font', { fontId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  },

  onFontsUpdated: (callback: (fonts: InstalledFont[]) => void): (() => void) => {
    let unlistenFn: (() => void) | null = null;
    let isUnsubscribed = false;

    listen<InstalledFont[]>('fonts-updated', (event) => {
      if (!isUnsubscribed) {
        callback(event.payload);
      }
    })
      .then((unlisten) => {
        if (isUnsubscribed) {
          unlisten();
        } else {
          unlistenFn = unlisten;
        }
      })
      .catch((err) => {
        console.warn('Failed to listen to fonts-updated event:', err);
      });

    return () => {
      isUnsubscribed = true;
      if (unlistenFn) {
        unlistenFn();
        unlistenFn = null;
      }
    };
  },
};
