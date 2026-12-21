import React from 'react';
import { Check, Copy, Folder, FolderOpen, RefreshCw } from 'lucide-react';
import { UsageMeter, UsageMeterSegment } from '@/components/ui/usage-meter';
import { cn } from '@/lib/utils';

export interface StorageCategoryItem {
  id: string;
  label: string;
  bytes: number;
  fileCount: number;
}

export interface WorkspaceStorageData {
  rootPath: string;
  totalBytes: number;
  fileCount: number;
  categories?: StorageCategoryItem[];
}

interface HubWorkspaceStorageCardProps {
  storageInfo: WorkspaceStorageData | null;
  isSpinning: boolean;
  onRefresh: () => void;
  onOpenFolder: () => void;
  onCopyPath: () => void;
  copiedPath: boolean;
}

const SMALL_PILL_CLS =
  'h-8 inline-flex items-center gap-1.5 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2f2f35] text-on-surface text-[11.5px] font-medium shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.25)] border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#383840] active:scale-[0.98] transition-all cursor-pointer';

/** Connects live Solstice workspace storage stats to the motion-powered UsageMeter component. */
export const HubWorkspaceStorageCard: React.FC<HubWorkspaceStorageCardProps> = ({
  storageInfo,
  isSpinning,
  onRefresh,
  onOpenFolder,
  onCopyPath,
  copiedPath,
}) => {
  const categories: StorageCategoryItem[] =
    storageInfo?.categories && storageInfo.categories.length > 0
      ? storageInfo.categories
      : [
          { id: 'docs', label: 'Documents', bytes: 0, fileCount: 0 },
          { id: 'pdf', label: 'PDFs', bytes: 0, fileCount: 0 },
          { id: 'whiteboard', label: 'Whiteboards', bytes: 0, fileCount: 0 },
          { id: 'photo', label: 'Photos', bytes: 0, fileCount: 0 },
          { id: 'recipes', label: 'Recipes', bytes: 0, fileCount: 0 },
          { id: 'fonts', label: 'Fonts', bytes: 0, fileCount: 0 },
        ];

  const totalBytes = storageInfo?.totalBytes ?? 0;
  const totalFiles = storageInfo?.fileCount ?? 0;

  const useMb = totalBytes >= 1024 * 1024 || totalBytes === 0;
  const divisor = useMb ? 1024 * 1024 : 1024;
  const unit = useMb ? 'MB' : 'KB';

  const toUnit = (bytes: number) => Math.round((bytes / divisor) * 10) / 10;

  const segments: UsageMeterSegment[] = categories.map((cat) => ({
    id: cat.id,
    label: cat.label,
    value: toUnit(cat.bytes),
  }));

  const limit = Math.max(
    segments.reduce((sum, s) => sum + s.value, 0),
    0
  );

  return (
    <UsageMeter
      label="Workspace storage"
      segments={segments}
      limit={limit}
      unit={unit}
      decimals={1}
      showFreeSegment={false}
      badgeLabel={`${totalFiles} ${totalFiles === 1 ? 'file' : 'files'}`}
      totalCaption={`${unit} across ${totalFiles} ${totalFiles === 1 ? 'file' : 'files'}`}
      headerAction={
        <button
          type="button"
          onClick={onRefresh}
          title="Refresh storage breakdown"
          aria-label="Refresh storage breakdown"
          className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-surface-container-lowest dark:bg-[#2f2f35] text-on-surface-variant hover:text-on-surface border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#383840] active:scale-[0.97] transition-all cursor-pointer"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isSpinning && 'animate-spin')} />
        </button>
      }
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Folder className="h-4 w-4 text-slate-400 dark:text-[#7c7c88] shrink-0" />
            <span className="text-xs font-medium text-on-surface truncate">
              Documents / Solstice
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={onCopyPath} className={SMALL_PILL_CLS}>
              {copiedPath ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedPath ? 'Copied' : 'Copy path'}</span>
            </button>

            <button type="button" onClick={onOpenFolder} className={SMALL_PILL_CLS}>
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Open Folder</span>
            </button>
          </div>
        </div>
      }
    />
  );
};
