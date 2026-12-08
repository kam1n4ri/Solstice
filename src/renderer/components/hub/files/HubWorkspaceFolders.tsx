import React, { useEffect, useMemo, useState } from 'react';
import GlassFolder, { ArtRecipe, FolderFile } from '@/components/ui/glass-folder-cards';
import { RecentFileRecord, ToolId } from '@shared/types';
import { ToolFilterId } from './HubFilesToolbar';

interface HubWorkspaceFoldersProps {
  files: RecentFileRecord[];
  selectedFilter: ToolFilterId;
  onOpenFile: (tool: ToolId, filePath: string) => void;
  onLaunchTool: (tool: ToolId) => void;
  onFilterTool: (tool: ToolFilterId) => void;
  onOpenFolder: () => void;
}

interface WorkspaceDef {
  id: Exclude<ToolFilterId, 'all'>;
  label: string;
  openCta: string;
  seed: number;
  lightArt: ArtRecipe;
  darkArt: ArtRecipe;
}

const WORKSPACES: WorkspaceDef[] = [
  {
    id: 'docs',
    label: 'Documents',
    openCta: 'New in Docs',
    seed: 3,
    lightArt: {
      style: 'streak',
      colors: ['#f5f8fd', '#dce8fb', '#bfd4f5', '#eef4fc'],
      scale: 0.7,
      warp: 1.5,
      angle: -0.45,
      gloss: 0.22,
      veins: 0,
    },
    darkArt: {
      style: 'streak',
      colors: ['#232a38', '#2d3b54', '#384b6b', '#202632'],
      scale: 0.7,
      warp: 1.5,
      angle: -0.45,
      gloss: 0.14,
      veins: 0,
    },
  },
  {
    id: 'pdf',
    label: 'PDFs',
    openCta: 'Open PDF Studio',
    seed: 7,
    lightArt: {
      style: 'streak',
      colors: ['#fcf7f9', '#f7dce5', '#edc2d2', '#faf2f5'],
      scale: 0.7,
      warp: 1.4,
      angle: 0.35,
      gloss: 0.22,
      veins: 0,
    },
    darkArt: {
      style: 'streak',
      colors: ['#2d2328', '#462f39', '#563946', '#251e22'],
      scale: 0.7,
      warp: 1.4,
      angle: 0.35,
      gloss: 0.14,
      veins: 0,
    },
  },
  {
    id: 'whiteboard',
    label: 'Whiteboards',
    openCta: 'New Whiteboard',
    seed: 11,
    lightArt: {
      style: 'streak',
      colors: ['#fdfaf5', '#f7ebd9', '#ecd4b2', '#faf6ef'],
      scale: 0.7,
      warp: 1.4,
      angle: -0.3,
      gloss: 0.2,
      veins: 0,
    },
    darkArt: {
      style: 'streak',
      colors: ['#2a261f', '#423929', '#524632', '#24211b'],
      scale: 0.7,
      warp: 1.4,
      angle: -0.3,
      gloss: 0.14,
      veins: 0,
    },
  },
  {
    id: 'photo',
    label: 'Photos',
    openCta: 'Open Photo Studio',
    seed: 17,
    lightArt: {
      style: 'streak',
      colors: ['#f9f7fd', '#e6def8', '#d2c4f0', '#f3effb'],
      scale: 0.7,
      warp: 1.5,
      angle: 0.4,
      gloss: 0.22,
      veins: 0,
    },
    darkArt: {
      style: 'streak',
      colors: ['#262233', '#383050', '#483d66', '#211d2b'],
      scale: 0.7,
      warp: 1.5,
      angle: 0.4,
      gloss: 0.14,
      veins: 0,
    },
  },
];

function formatShortSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const HubWorkspaceFolders: React.FC<HubWorkspaceFoldersProps> = ({
  files,
  selectedFilter,
  onOpenFile,
  onLaunchTool,
  onFilterTool,
  onOpenFolder,
}) => {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const grouped = useMemo(() => {
    const map: Record<Exclude<ToolFilterId, 'all'>, RecentFileRecord[]> = {
      docs: [],
      pdf: [],
      whiteboard: [],
      photo: [],
    };
    for (const file of files) {
      if (
        file.tool === 'docs' ||
        file.tool === 'pdf' ||
        file.tool === 'whiteboard' ||
        file.tool === 'photo'
      ) {
        map[file.tool].push(file);
      }
    }
    (Object.keys(map) as Array<Exclude<ToolFilterId, 'all'>>).forEach((k) => {
      map[k].sort((a, b) => (b.lastModified || 0) - (a.lastModified || 0));
    });
    return map;
  }, [files]);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-3 px-0.5">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Workspaces
        </span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Click a folder to preview &amp; filter files below
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 justify-items-center pt-2 pb-1">
        {WORKSPACES.map((ws, idx) => {
          const allForTool = grouped[ws.id];
          const topFourNewestFirst = allForTool.slice(0, 4);
          // Reversed so the newest item sits on top (front) of the stack inside GlassFolder
          const pocketRecords = [...topFourNewestFirst].reverse();
          const folderFiles: FolderFile[] = pocketRecords.map((f) => ({
            name: f.fileName,
            meta: formatShortSize(f.fileSize) || undefined,
          }));
          const isSelected = selectedFilter === ws.id;

          return (
            <div key={ws.id} className="flex flex-col items-center gap-2.5">
              <GlassFolder
                label={ws.label}
                  meta={`${allForTool.length} ${allForTool.length === 1 ? 'file' : 'files'}`}
                  tone={isDark ? 'dark' : 'light'}
                  art={isDark ? ws.darkArt : ws.lightArt}
                  seed={ws.seed}
                  width={220}
                  action="more"
                  appear={false}
                  appearDelay={idx * 70}
                  files={folderFiles}
                  open={isSelected}
                  dismissOnOutsideClick={false}
                  onOpenChange={(nextOpen) => {
                    if (nextOpen) {
                      onFilterTool(ws.id);
                    } else if (isSelected) {
                      onFilterTool('all');
                    }
                  }}
                  onFileSelect={(_, index) => {
                    const target = pocketRecords[index];
                    if (target) onOpenFile(ws.id, target.filePath);
                  }}
                  menu={[
                    {
                      label: isSelected ? 'Show all files below' : `Filter ${ws.label} below`,
                      onSelect: () => onFilterTool(isSelected ? 'all' : ws.id),
                    },
                    { label: ws.openCta, onSelect: () => onLaunchTool(ws.id) },
                    { label: 'Show in File Manager', onSelect: onOpenFolder },
                  ]}
                />
            </div>
          );
        })}
      </div>
    </section>
  );
};
