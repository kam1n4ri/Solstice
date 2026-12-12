import type React from 'react';
import {
  Layers,
  Scissors,
  Grid,
  Stamp,
  Hash,
  Image as ImageIcon,
  Shield,
  Minimize2,
  ScanText,
  EyeOff,
  FileText,
} from 'lucide-react';

export type PdfToolCategory = 'all' | 'pages' | 'convert' | 'security';

export interface PdfToolEntry {
  id: string;
  name: string;
  shortHint: string;
  description: string;
  category: Exclude<PdfToolCategory, 'all'>;
  featured?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const PDF_TOOL_CATEGORIES: Array<{ id: PdfToolCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pages', label: 'Pages & Structure' },
  { id: 'convert', label: 'Convert & Stamp' },
  { id: 'security', label: 'Privacy & Security' },
];

/** Ordered so the top 4 form a balanced tall-stack-tall bento header on Tools view. */
export const PDF_TOOLS: PdfToolEntry[] = [
  {
    id: 'organize',
    name: 'Organize Pages',
    shortHint: 'Reorder, rotate, or delete pages',
    description: 'Reorder pages visually, rotate 90°, or remove unwanted pages.',
    category: 'pages',
    featured: true,
    icon: Grid,
  },
  {
    id: 'merge',
    name: 'Merge PDF',
    shortHint: 'Combine PDFs in your chosen order',
    description: 'Combine multiple PDFs into one file in your chosen order.',
    category: 'pages',
    featured: true,
    icon: Layers,
  },
  {
    id: 'convert',
    name: 'Images & PDF',
    shortHint: 'Convert images and PDF pages',
    description: 'Turn JPG or PNG photos into PDFs, or export pages as images.',
    category: 'convert',
    icon: ImageIcon,
  },
  {
    id: 'split',
    name: 'Split PDF',
    shortHint: 'Extract pages or split by cut lines',
    description: 'Extract page ranges or burst every page into separate files.',
    category: 'pages',
    featured: true,
    icon: Scissors,
  },
  {
    id: 'watermark',
    name: 'Watermark PDF',
    shortHint: 'Stamp text or image watermarks',
    description: 'Add clean diagonal or centered text watermarks offline.',
    category: 'convert',
    icon: Stamp,
  },
  {
    id: 'page-numbers',
    name: 'Page Numbers',
    shortHint: 'Add crisp headers or footers',
    description: 'Stamp crisp page numbers across headers or footers.',
    category: 'convert',
    icon: Hash,
  },
  {
    id: 'security',
    name: 'Protect & Unlock',
    shortHint: 'Encrypt or remove PDF passwords',
    description: 'Add AES-256 encryption or unlock existing protected PDFs.',
    category: 'security',
    icon: Shield,
  },
  {
    id: 'compress',
    name: 'Compress PDF',
    shortHint: 'Shrink file size offline cleanly',
    description: 'Shrink oversized PDFs cleanly while preserving clarity.',
    category: 'convert',
    featured: true,
    icon: Minimize2,
  },
  {
    id: 'ocr',
    name: 'Recognize Text (OCR)',
    shortHint: 'Make scanned pages searchable',
    description: 'Make scanned PDFs searchable and extract text cleanly.',
    category: 'convert',
    icon: ScanText,
  },
  {
    id: 'redact',
    name: 'Redact PDF',
    shortHint: 'Permanently erase sensitive areas',
    description: 'Permanently erase sensitive text and areas from pages.',
    category: 'security',
    icon: EyeOff,
  },
  {
    id: 'pdf-to-docs',
    name: 'PDF to Docs',
    shortHint: 'Convert into an editable Solstice Doc',
    description: 'Rebuild headings, paragraphs, lists, and figures in Solstice Docs for full rewriting.',
    category: 'convert',
    icon: FileText,
  },
];

export const FEATURED_HOME_TOOL_IDS = ['merge', 'split', 'organize', 'compress'] as const;
