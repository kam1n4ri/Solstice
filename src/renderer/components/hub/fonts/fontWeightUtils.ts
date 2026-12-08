import { GoogleCatalogFont, InstalledFont } from '@shared/types';

export interface WeightOption {
  label: string;
  value: number;
}

export const ALL_WEIGHT_OPTIONS: Array<{ keyword: string; opt: WeightOption }> = [
  { keyword: 'light', opt: { label: 'Light', value: 300 } },
  { keyword: 'regular', opt: { label: 'Regular', value: 400 } },
  { keyword: 'medium', opt: { label: 'Medium', value: 500 } },
  { keyword: 'semibold', opt: { label: 'SemiBold', value: 600 } },
  { keyword: 'bold', opt: { label: 'Bold', value: 700 } },
];

export const QUICK_FONT_SAMPLES = [
  { label: 'Pangram', text: 'The quick brown fox jumps over the lazy dog.' },
  { label: 'Alphabet', text: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 !@#$%&*' },
  { label: 'Headline', text: 'Crafted typography brings clarity to every page.' },
];

export const FONT_CATEGORY_LABELS: Record<string, string> = {
  'sans-serif': 'Sans-Serif',
  serif: 'Serif',
  handwriting: 'Script',
  display: 'Display',
  monospace: 'Monospace',
};

/** Resolves available numeric weights for previewing a built-in, custom, or Google font. */
export function resolveFontWeightOptions(
  font: GoogleCatalogFont | InstalledFont,
  isInstalled: boolean,
  isPreinstalled?: boolean
): WeightOption[] {
  if ('weights' in font && font.weights && font.weights !== 'Google Font') {
    const lower = font.weights.toLowerCase();
    const matched = ALL_WEIGHT_OPTIONS.filter(({ keyword }) =>
      keyword === 'bold' ? /\bbold\b/.test(lower) : lower.includes(keyword)
    ).map((m) => m.opt);
    if (matched.length > 0) return matched;
  }

  if (isInstalled && !isPreinstalled) {
    const hasBold = Boolean('boldFileName' in font && font.boldFileName);
    return hasBold
      ? [
          { label: 'Regular', value: 400 },
          { label: 'Bold', value: 700 },
        ]
      : [{ label: 'Regular', value: 400 }];
  }

  return ALL_WEIGHT_OPTIONS.map((m) => m.opt);
}
