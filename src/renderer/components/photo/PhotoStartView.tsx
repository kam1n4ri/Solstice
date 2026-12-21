import React from 'react';
import { motion } from 'motion/react';
import { FolderOpen, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { PhotoRecentItem } from '@shared/types/photo';

interface PhotoStartViewProps {
  recentProjects: PhotoRecentItem[];
  onOpenImage: () => void;
  onNewCanvas: () => void;
  onOpenRecent: (filePath: string) => void;
  onDeleteRecent: (filePath: string) => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Option A: Clean dark Start View right inside the Studio canvas — zero light-to-dark flash. */
export const PhotoStartView: React.FC<PhotoStartViewProps> = ({
  recentProjects,
  onOpenImage,
  onNewCanvas,
  onOpenRecent,
  onDeleteRecent,
}) => {
  return (
    <div className="flex-1 min-w-0 min-h-0 bg-[#1b1b1e] overflow-y-auto photo-scroll flex items-center justify-center p-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[660px] space-y-8"
      >
        {/* Minimal Studio Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#f4f4f6]">
              Solstice <span className="font-normal text-[#9a9aa2]">photo</span>
            </h1>
            <p className="text-[12px] text-[#8f8f98] mt-1">
              Full-resolution GPU studio · Originals stay untouched in working copies
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenImage}
              className="h-[32px] px-3.5 rounded-[7px] inline-flex items-center gap-2 text-[12px] font-medium bg-[#6e58a6] hover:bg-[#7d66b8] text-white transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Open Image</span>
            </button>
            <button
              type="button"
              onClick={onNewCanvas}
              className="h-[32px] px-3.5 rounded-[7px] inline-flex items-center gap-2 text-[12px] font-medium bg-[#2a2a2e] hover:bg-[#34343a] text-[#ececef] border border-white/[0.08] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Canvas</span>
            </button>
          </div>
        </div>

        {/* Drop Hint Strip */}
        <div
          onClick={onOpenImage}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onOpenImage()}
          className="rounded-[10px] bg-[#222226] hover:bg-[#26262b] border border-dashed border-white/[0.11] hover:border-white/[0.2] px-6 py-7 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
        >
          <ImageIcon className="w-5 h-5 text-[#7a7a84] mb-2" />
          <p className="text-[12.5px] font-medium text-[#d4d4d8]">
            Drop a high-resolution image anywhere in this window
          </p>
          <p className="text-[11px] text-[#7a7a84] mt-1">
            PNG · JPEG · WebP · TIFF · BMP · GIF · .solphoto
          </p>
        </div>

        {/* Recent Working Copies */}
        {recentProjects.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[11.5px] font-medium text-[#9a9aa2]">
                Recent Projects
              </h2>
              <span className="text-[10.5px] text-[#6d6d76] photo-tabular">
                {recentProjects.length}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {recentProjects.slice(0, 9).map((item) => {
                const title = item.fileName.replace(/\.solphoto$/i, '');
                return (
                  <div
                    key={item.filePath}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenRecent(item.filePath)}
                    onKeyDown={(e) => e.key === 'Enter' && onOpenRecent(item.filePath)}
                    className="group relative rounded-[8px] bg-[#232326] border border-white/[0.07] hover:border-white/[0.18] overflow-hidden transition-all cursor-pointer"
                  >
                    <div className="h-[104px] bg-[#18181b] flex items-center justify-center overflow-hidden">
                      {item.previewDataUrl ? (
                        <img
                          src={item.previewDataUrl}
                          alt={title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          draggable={false}
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-[#52525b]" />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRecent(item.filePath);
                      }}
                      title="Delete working copy"
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-[5px] bg-[#18181b]/85 text-[#a1a1aa] hover:text-rose-400 inline-flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>

                    <div className="px-2.5 py-2">
                      <p className="text-[11.5px] font-medium text-[#ececef] truncate">{title}</p>
                      <p className="text-[10px] text-[#7a7a84] photo-tabular mt-0.5 truncate">
                        {item.width && item.height
                          ? `${item.width} × ${item.height} px`
                          : formatSize(item.fileSize)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </motion.div>
    </div>
  );
};
