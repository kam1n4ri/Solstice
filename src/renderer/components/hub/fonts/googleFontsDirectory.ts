import { GoogleCatalogFont } from '@shared/types';
import { GOOGLE_FONTS_CATALOG } from './HubFontsCatalog';

type FontCat = GoogleCatalogFont['category'];

const CATEGORY_META: Array<{ id: FontCat; tagline: string; sample: string }> = [
  {
    id: 'sans-serif',
    tagline: 'Clean sans-serif from Google Fonts',
    sample: 'Sphinx of black quartz, judge my vow.',
  },
  {
    id: 'serif',
    tagline: 'Editorial serif from Google Fonts',
    sample: 'Literary prose with timeless warmth and rhythm.',
  },
  {
    id: 'handwriting',
    tagline: 'Script & handwriting from Google Fonts',
    sample: 'A joyful handwritten touch on every page.',
  },
  {
    id: 'display',
    tagline: 'Expressive display typeface from Google Fonts',
    sample: 'Designed for bold headlines and posters.',
  },
  {
    id: 'monospace',
    tagline: 'Fixed-width monospace from Google Fonts',
    sample: 'const ready = (items: number) => items > 0;',
  },
];

const CACHE_KEY = 'solstice-google-fonts-dir-v1';
const CACHE_TTL_MS = 7 * 86_400_000;

let memoryCatalog: GoogleCatalogFont[] | null = null;
let directoryPromise: Promise<GoogleCatalogFont[]> | null = null;
const loadedPreviewFamilies = new Set<string>();
const loadedTesterWeightFamilies = new Set<string>();

function mergeWithCurated(extra: GoogleCatalogFont[]): GoogleCatalogFont[] {
  const seen = new Set(GOOGLE_FONTS_CATALOG.map((f) => f.name.toLowerCase()));
  const tail = extra.filter((f) => !seen.has(f.name.toLowerCase()));
  return [...GOOGLE_FONTS_CATALOG, ...tail];
}

function readCachedDirectory(): GoogleCatalogFont[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; fonts?: GoogleCatalogFont[] };
    if (!parsed?.savedAt || !Array.isArray(parsed.fonts)) return null;
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
    return mergeWithCurated(parsed.fonts);
  } catch {
    return null;
  }
}

export async function loadFullGoogleFontsCatalog(): Promise<GoogleCatalogFont[]> {
  if (memoryCatalog) return memoryCatalog;

  const cached = readCachedDirectory();
  if (cached && cached.length > GOOGLE_FONTS_CATALOG.length) {
    memoryCatalog = cached;
    return cached;
  }

  if (directoryPromise) return directoryPromise;

  directoryPromise = (async () => {
    try {
      const results = await Promise.all(
        CATEGORY_META.map(async (cat) => {
          const url = `https://cdn.jsdelivr.net/gh/hasinhayder/google-fonts/categories/${cat.id}/latin/fonts.json`;
          const res = await fetch(url);
          if (!res.ok) return [] as GoogleCatalogFont[];
          const data = (await res.json()) as { fonts?: unknown };
          if (!Array.isArray(data.fonts)) return [] as GoogleCatalogFont[];
          return data.fonts
            .filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
            .map((name) => ({
              id: name,
              name,
              category: cat.id,
              tagline: cat.tagline,
              weights: 'Google Font',
              previewSentence: cat.sample,
            }));
        })
      );

      const merged = mergeWithCurated(results.flat());
      if (merged.length > GOOGLE_FONTS_CATALOG.length) {
        memoryCatalog = merged;
        try {
          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({ savedAt: Date.now(), fonts: merged.slice(GOOGLE_FONTS_CATALOG.length) })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return merged;
    } catch {
      return GOOGLE_FONTS_CATALOG;
    } finally {
      directoryPromise = null;
    }
  })();

  return directoryPromise;
}

/** Lazily injects Google Fonts CSS preview stylesheets only for visible/searched families. */
export function ensureFontPreviewStylesheets(
  fontNames: string[],
  onStatus?: (failed: boolean) => void
): void {
  const missing = fontNames
    .map((n) => n.trim())
    .filter((n) => n.length > 0 && !loadedPreviewFamilies.has(n.toLowerCase()));

  if (missing.length === 0) return;

  const CHUNK_SIZE = 20;
  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const batch = missing.slice(i, i + CHUNK_SIZE);
    batch.forEach((n) => loadedPreviewFamilies.add(n.toLowerCase()));

    const query = batch.map((n) => `family=${encodeURIComponent(n)}`).join('&');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
    link.onload = () => onStatus?.(false);
    link.onerror = () => {
      batch.forEach((n) => loadedPreviewFamilies.delete(n.toLowerCase()));
      onStatus?.(true);
    };
    document.head.appendChild(link);
  }
}

/** Loads full weight axis on demand when opening a font inside the Type Tester modal. */
export function ensureTesterFontWeights(fontName: string): void {
  const key = fontName.trim().toLowerCase();
  if (!key || loadedTesterWeightFamilies.has(key)) return;
  loadedTesterWeightFamilies.add(key);

  const tryVariants = [
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@300;400;500;600;700&display=swap`,
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@400;700&display=swap`,
  ];

  const loadIdx = (idx: number) => {
    if (idx >= tryVariants.length) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = tryVariants[idx];
    link.onerror = () => {
      link.remove();
      loadIdx(idx + 1);
    };
    document.head.appendChild(link);
  };

  loadIdx(0);
}
