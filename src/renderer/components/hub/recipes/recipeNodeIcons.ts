import React from 'react';
import {
  ArrowRightLeft,
  FileImage,
  FileText,
  FileUp,
  Images,
  ImageUp,
  Lock,
  Merge,
  Minimize2,
  Save,
  ScanText,
  Scissors,
  Stamp,
  Unlock,
} from 'lucide-react';
import { RecipeNodeKind } from '@shared/types/recipes';

export const RECIPE_NODE_ICONS: Record<
  RecipeNodeKind,
  React.ComponentType<{ className?: string }>
> = {
  input_files: FileUp,
  photo_ai_upscale: ImageUp,
  image_stamp_logo: Stamp,
  image_convert: ArrowRightLeft,
  pdf_to_images: Images,
  images_to_pdf: FileImage,
  pdf_merge: Merge,
  pdf_extract_pages: Scissors,
  pdf_compress: Minimize2,
  pdf_ocr: ScanText,
  pdf_protect: Lock,
  pdf_unlock: Unlock,
  pdf_to_docs: FileText,
  output_save: Save,
};
