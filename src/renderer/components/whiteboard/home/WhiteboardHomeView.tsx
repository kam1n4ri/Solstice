import React, { useEffect, useRef } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { WhiteboardHomeSidebar } from './WhiteboardHomeSidebar';
import { WhiteboardHomeHeader } from './WhiteboardHomeHeader';
import { WhiteboardHeroCard } from './WhiteboardHeroCard';
import { WhiteboardTemplatesStrip } from './WhiteboardTemplatesStrip';
import { WhiteboardAllTemplatesView } from './WhiteboardAllTemplatesView';
import { WhiteboardRecentList } from './WhiteboardRecentList';
import { WhiteboardDeleteConfirmModal } from './WhiteboardDeleteConfirmModal';
import { WHITEBOARD_TEMPLATES } from './WhiteboardTemplatesCatalog';
import { useWhiteboardHome } from './useWhiteboardHome';
import type { WhiteboardInitialData } from '../WhiteboardConstants';

export type WhiteboardOpenPayload = WhiteboardInitialData;

interface WhiteboardHomeViewProps {
  onOpenBoard: (payload: WhiteboardInitialData) => void;
  initialErrorMessage?: string | null;
  disableFileDrop?: boolean;
}

/** Main landing workspace for Solstice Whiteboard matching Hub, PDF & Docs' inset shell & palette. */
export const WhiteboardHomeView: React.FC<WhiteboardHomeViewProps> = ({
  onOpenBoard,
  initialErrorMessage,
  disableFileDrop = false,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    boards,
    isLoading,
    isPreparing,
    preparingId,
    isNativeDragOver,
    errorMessage,
    setErrorMessage,
    deletingBoard,
    setDeletingBoard,
    fileInputRef,
    handleSelectTemplate,
    handleOpenFilePicker,
    handleDropFiles,
    handleOpenRecent,
    handleToggleStar,
    handleRevealFolder,
    handlePromptRemove,
    handleConfirmRemoveFromRecents,
    handleConfirmDeleteFromDisk,
  } = useWhiteboardHome({ onOpenBoard, initialErrorMessage, disableFileDrop });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchQuery]);

  const blankTemplate = WHITEBOARD_TEMPLATES[0];
  const handleCreateNewBlank = () => {
    if (blankTemplate) {
      handleSelectTemplate(blankTemplate);
    }
  };

  const isSearching = Boolean(searchQuery.trim());

  return (
    <div className="flex h-screen w-screen bg-surface-container-low text-on-surface select-none overflow-hidden font-sans antialiased animate-in fade-in duration-150">
      <WhiteboardHomeSidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setSearchQuery('');
        }}
      />

      <div className="flex-1 min-w-0 p-2.5 pl-0 flex">
        <div className="solstice-inset-canvas flex-1 flex flex-col min-w-0 rounded-2xl bg-[#f6f8fb] dark:bg-[#1b1b1e] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_2px_20px_rgba(0,0,0,0.42)] overflow-y-auto [scrollbar-gutter:stable]">
          <main className="flex-1 max-w-5xl w-full mx-auto px-8 pt-6 pb-12 flex flex-col">
            <WhiteboardHomeHeader
              activeTab={activeTab}
              searchInputRef={searchInputRef}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />

            {errorMessage && (
              <div className="mb-5 px-4 py-2.5 rounded-xl bg-rose-50/85 dark:bg-rose-500/15 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="p-0.5 rounded-md hover:bg-rose-100/70 dark:hover:bg-rose-900/40 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div key={activeTab} className="animate-view-enter flex-1 flex flex-col">
              {activeTab === 'home' ? (
                <>
                  {!isSearching && (
                    <WhiteboardHeroCard
                      onNewBoard={handleCreateNewBlank}
                      onOpenFile={handleOpenFilePicker}
                      onDropFiles={handleDropFiles}
                      isNativeDragOver={isNativeDragOver}
                      isPreparing={isPreparing}
                      preparingBlank={isPreparing && preparingId === blankTemplate?.id}
                    />
                  )}

                  <WhiteboardTemplatesStrip
                    searchQuery={searchQuery}
                    isPreparing={isPreparing}
                    preparingId={preparingId}
                    onSelectTemplate={handleSelectTemplate}
                    onOpenAllTemplates={() => setActiveTab('templates')}
                  />

                  {isLoading ? (
                    <div className="flex items-center justify-center p-14 text-xs text-outline font-medium">
                      Loading recent boards...
                    </div>
                  ) : (
                    <WhiteboardRecentList
                      boards={boards}
                      searchQuery={searchQuery}
                      onOpenBoard={handleOpenRecent}
                      onToggleStar={handleToggleStar}
                      onRevealFolder={handleRevealFolder}
                      onRemoveBoard={handlePromptRemove}
                      onClearSearch={() => setSearchQuery('')}
                      isPreparing={isPreparing}
                      preparingId={preparingId}
                    />
                  )}
                </>
              ) : (
                <WhiteboardAllTemplatesView
                  searchQuery={searchQuery}
                  isPreparing={isPreparing}
                  preparingId={preparingId}
                  onSelectTemplate={handleSelectTemplate}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Hidden Fallback File Input for Browser Preview */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.tldr,.json,.solstice"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleDropFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <WhiteboardDeleteConfirmModal
        isOpen={Boolean(deletingBoard)}
        board={deletingBoard}
        onClose={() => setDeletingBoard(null)}
        onRemoveFromRecents={handleConfirmRemoveFromRecents}
        onDeleteFromDisk={handleConfirmDeleteFromDisk}
      />
    </div>
  );
};
