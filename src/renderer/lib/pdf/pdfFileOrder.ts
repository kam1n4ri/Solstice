/**
 * Natural filename comparison (e.g. 0001..0027, page2 before page10).
 */
export function compareNaturalFileNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function sortByNaturalFileName<T extends { fileName: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => compareNaturalFileNames(a.fileName, b.fileName));
}
