import React, { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { PhotoOpenPayload } from '../engine/photoTypes';
import { PhotoHomeHeader } from './PhotoHomeHeader';
import { PhotoRecentGrid } from './PhotoRecentGrid';
import { PhotoDeleteConfirmModal } from './PhotoDeleteConfirmModal';
import { usePhotoHome } from './usePhotoHome';

interface PhotoHomeViewProps {
  onOpenProject: (payload: PhotoOpenPayload) => void;
  initialErrorMessage?: string | null;
  disableFileDrop?: boolean;
}

export const PhotoHomeView: React.FC<PhotoHomeViewProps> = ({
  onOpenProject,
  initialErrorMessage,
  disableFileDrop = false,
}) => {
  const {
    searchQuery,
    setSearchQuery,
    recentItems,
    isLoading,
    errorToast,
    setErrorToast,
    pendingDelete,
    setPendingDelete,
    fileInputRef,
    handleOpenNative,
    handleDropBrowserFile,
    handleCreateBlank,
    handleSelectPreset,
    handleCreateCustom,
    handleOpenRecent,
    handleConfirmRemove,
    handleConfirmDelete,
  } = usePhotoHome({ onOpenProject, initialErrorMessage, disableFileDrop });

  const [isDragOver, setIsDragOver] = useState(false);

  const filtered = recentItems.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) handleDropBrowserFile(f);
      }}
      className="h-screen w-screen bg-surface-container-low font-sans text-on-surface antialiased select-none p-2.5 flex flex-col overflow-hidden animate-in fade-in duration-150"
    >
      <div
        className={`flex-1 flex flex-col min-w-0 rounded-2xl bg-surface-container-lowest border transition-colors overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_48px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.04)] ${
          isDragOver
            ? 'border-fuchsia-300/80 dark:border-fuchsia-700/70'
            : 'border-outline-variant/25 dark:border-white/[0.08]'
        }`}
      >
        <PhotoHomeHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenFile={handleOpenNative}
          onCreateBlank={handleCreateBlank}
          onSelectPreset={handleSelectPreset}
          onCreateCustom={handleCreateCustom}
        />

        <main className="flex-1 overflow-y-auto px-7 pt-6 pb-12 custom-scrollbar">
          <div className="max-w-5xl mx-auto">
            {errorToast && (
              <div className="mb-5 px-4 py-2.5 rounded-xl bg-rose-50/75 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{errorToast}</span>
                </div>
                <button type="button" onClick={() => setErrorToast(null)} className="p-0.5 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {recentItems.length > 0 && (
              <div className="mb-4 flex items-center justify-between px-0.5">
                <h1 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  Recent gallery
                </h1>
                <span className="text-[11px] font-mono text-outline">{filtered.length}</span>
              </div>
            )}

            {isLoading ? (
              <div className="flex items-center justify-center p-14 text-xs text-outline">
                Loading gallery...
              </div>
            ) : (
              <PhotoRecentGrid
                items={filtered}
                hasQuery={Boolean(searchQuery.trim())}
                onOpenItem={handleOpenRecent}
                onDeleteItem={(item) => setPendingDelete(item)}
                onOpenFile={handleOpenNative}
                onCreateBlank={handleCreateBlank}
              />
            )}
          </div>
        </main>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.solphoto"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleDropBrowserFile(f);
          e.target.value = '';
        }}
      />

      <PhotoDeleteConfirmModal
        item={pendingDelete}
        onClose={() => setPendingDelete(null)}
        onRemoveFromRecents={handleConfirmRemove}
        onDeleteFromDisk={handleConfirmDelete}
      />
    </div>
  );
};
