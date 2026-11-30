export interface SplitPartition {
  id: string;
  name: string;
  fromPage: number;
  toPage: number;
  colorIndex: number;
}

export interface SplitResultFile {
  filePath: string;
  fileName: string;
  pageCount: number;
  fileSize?: number;
  data?: Uint8Array;
}

export interface PartitionPalette {
  badgeBg: string;
  badgeText: string;
  cardBorder: string;
  cardBg: string;
  accentText: string;
  dotBg: string;
}

export const PARTITION_PALETTES: PartitionPalette[] = [
  {
    badgeBg: 'bg-rose-100/80 dark:bg-rose-950/50',
    badgeText: 'text-rose-800 dark:text-rose-300',
    cardBorder: 'border-rose-300/80 dark:border-rose-700/60',
    cardBg: 'bg-rose-50/30 dark:bg-rose-950/25',
    accentText: 'text-rose-600 dark:text-rose-400',
    dotBg: 'bg-rose-400',
  },
  {
    badgeBg: 'bg-blue-100/80 dark:bg-blue-950/50',
    badgeText: 'text-blue-800 dark:text-blue-300',
    cardBorder: 'border-blue-300/80 dark:border-blue-700/60',
    cardBg: 'bg-blue-50/30 dark:bg-blue-950/25',
    accentText: 'text-blue-600 dark:text-blue-400',
    dotBg: 'bg-blue-400',
  },
  {
    badgeBg: 'bg-emerald-100/80 dark:bg-emerald-950/50',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    cardBorder: 'border-emerald-300/80 dark:border-emerald-700/60',
    cardBg: 'bg-emerald-50/30 dark:bg-emerald-950/25',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    dotBg: 'bg-emerald-400',
  },
  {
    badgeBg: 'bg-amber-100/80 dark:bg-amber-950/50',
    badgeText: 'text-amber-800 dark:text-amber-300',
    cardBorder: 'border-amber-300/80 dark:border-amber-700/60',
    cardBg: 'bg-amber-50/30 dark:bg-amber-950/25',
    accentText: 'text-amber-600 dark:text-amber-400',
    dotBg: 'bg-amber-400',
  },
  {
    badgeBg: 'bg-purple-100/80 dark:bg-purple-950/50',
    badgeText: 'text-purple-800 dark:text-purple-300',
    cardBorder: 'border-purple-300/80 dark:border-purple-700/60',
    cardBg: 'bg-purple-50/30 dark:bg-purple-950/25',
    accentText: 'text-purple-600 dark:text-purple-400',
    dotBg: 'bg-purple-400',
  },
  {
    badgeBg: 'bg-teal-100/80 dark:bg-teal-950/50',
    badgeText: 'text-teal-800 dark:text-teal-300',
    cardBorder: 'border-teal-300/80 dark:border-teal-700/60',
    cardBg: 'bg-teal-50/30 dark:bg-teal-950/25',
    accentText: 'text-teal-600 dark:text-teal-400',
    dotBg: 'bg-teal-400',
  },
];
