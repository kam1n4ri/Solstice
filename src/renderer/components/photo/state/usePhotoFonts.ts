import { useEffect, useState } from 'react';
import { InstalledFont } from '@shared/types/fonts';

export interface PhotoFontOption {
  family: string;
  label: string;
  source: 'builtin' | 'library';
}

const BUILTIN_FONTS: PhotoFontOption[] = [
  { family: 'Inter', label: 'Inter', source: 'builtin' },
  { family: 'Montserrat', label: 'Montserrat', source: 'builtin' },
  { family: 'Playfair Display', label: 'Playfair Display', source: 'builtin' },
  { family: 'Lora', label: 'Lora', source: 'builtin' },
  { family: 'Merriweather', label: 'Merriweather', source: 'builtin' },
  { family: 'Oswald', label: 'Oswald', source: 'builtin' },
  { family: 'Roboto', label: 'Roboto', source: 'builtin' },
  { family: 'Roboto Serif', label: 'Roboto Serif', source: 'builtin' },
  { family: 'Lexend', label: 'Lexend', source: 'builtin' },
  { family: 'Nunito', label: 'Nunito', source: 'builtin' },
  { family: 'Spectral', label: 'Spectral', source: 'builtin' },
  { family: 'EB Garamond', label: 'EB Garamond', source: 'builtin' },
  { family: 'Comfortaa', label: 'Comfortaa', source: 'builtin' },
  { family: 'Caveat', label: 'Caveat', source: 'builtin' },
  { family: 'Pacifico', label: 'Pacifico', source: 'builtin' },
  { family: 'Lobster', label: 'Lobster', source: 'builtin' },
  { family: 'JetBrains Mono', label: 'JetBrains Mono', source: 'builtin' },
  { family: 'Roboto Mono', label: 'Roboto Mono', source: 'builtin' },
];

const injectedFontIds = new Set<string>();

async function injectInstalledFonts(installed: InstalledFont[]): Promise<boolean> {
  let loadedAny = false;
  for (const font of installed) {
    if (injectedFontIds.has(font.id)) continue;
    const faceUrl = font.dataUrl || font.boldDataUrl;
    if (!faceUrl) continue;
    try {
      const face = new FontFace(font.name, `url(${faceUrl})`, { weight: '400' });
      const loaded = await face.load();
      document.fonts.add(loaded);
      if (font.boldDataUrl) {
        const boldFace = new FontFace(font.name, `url(${font.boldDataUrl})`, { weight: '700' });
        const loadedBold = await boldFace.load();
        document.fonts.add(loadedBold);
      }
      injectedFontIds.add(font.id);
      loadedAny = true;
    } catch {
      // Ignore individual malformed font files
    }
  }
  return loadedAny;
}

/** Connects Solstice Photo's Type tool to built-in fonts + user's installed Solstice Fonts Library. */
export function usePhotoFonts(): { fonts: PhotoFontOption[]; fontTick: number } {
  const [installed, setInstalled] = useState<InstalledFont[]>([]);
  const [fontTick, setFontTick] = useState(0);

  useEffect(() => {
    let alive = true;
    const sync = async (list: InstalledFont[]) => {
      if (!alive) return;
      setInstalled(list);
      const added = await injectInstalledFonts(list);
      if (alive && added) setFontTick((t) => t + 1);
    };

    window.solsticeAPI?.getInstalledFonts?.().then(sync).catch(() => {});
    const unsub = window.solsticeAPI?.onFontsUpdated?.((list) => {
      void sync(list);
    });
    return () => {
      alive = false;
      unsub?.();
    };
  }, []);

  const seen = new Set<string>();
  const merged: PhotoFontOption[] = [];
  for (const f of installed) {
    if (!seen.has(f.name.toLowerCase())) {
      seen.add(f.name.toLowerCase());
      merged.push({ family: f.name, label: `${f.name} (Library)`, source: 'library' });
    }
  }
  for (const b of BUILTIN_FONTS) {
    if (!seen.has(b.family.toLowerCase())) {
      seen.add(b.family.toLowerCase());
      merged.push(b);
    }
  }
  return { fonts: merged, fontTick };
}
