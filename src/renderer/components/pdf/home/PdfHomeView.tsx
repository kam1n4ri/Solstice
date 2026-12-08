import React, { useEffect, useRef } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { PdfHomeSidebar } from './PdfHomeSidebar';
import { PdfHomeHeader } from './PdfHomeHeader';
import { PdfDropHero } from './PdfDropHero';
import { PdfToolsStrip } from './PdfToolsStrip';
import { PdfRecentList } from './PdfRecentList';
import { PdfAllToolsView } from './PdfAllToolsView';
import { PdfDeleteConfirmModal } from './PdfDeleteConfirmModal';
import { usePdfHome } from './usePdfHome';

interface PdfHomeViewProps {
  onDocumentSelected: (filePath: string | null, data: Uint8Array, fileName: string) => void;
  onOpenTool: (toolId: string) => void;
  disableFileDrop?: boolean;
}

/** Main landing workspace for Solstice PDF matching Hub's inset shell & Light Mode palette. */
export const PdfHomeView: React.FC<PdfHomeViewProps> = ({
  onDocumentSelected,
  onOpenTool,
  disableFileDrop = false,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const {
    activeTab, setActiveTab,
    recentItems, searchQuery, setSearchQuery,
    isLoading, isOpening, errorMessage, setErrorMessage,
    pendingDeleteItem, setPendingDeleteItem,
    handleOpenFile, handleCreateBlank, handleDropFiles,
    handleOpenItem, handleToggleStar, handleRevealFolder,
    handleDeleteItem, handleRemoveFromRecents, handleDeleteFromDisk,
  } = usePdfHome({ onDocumentSelected, disableFileDrop });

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

  const isSearching = Boolean(searchQuery.trim());

  return (
    <div className="flex h-screen w-screen bg-surface-container-low text-on-surface select-none overflow-hidden font-sans antialiased animate-in fade-in duration-150">
      <PdfHomeSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="flex-1 min-w-0 p-2.5 pl-0 flex">
        <div className="flex-1 flex flex-col min-w-0 rounded-2xl bg-[#f6f8fb] dark:bg-[#1c1e24] border border-outline-variant/25 dark:border-white/[0.06] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_48px_rgba(0,0,0,0.36),inset_0_1px_0_rgba(255,255,255,0.03)] overflow-y-auto [scrollbar-gutter:stable]">
          <main className="flex-1 max-w-5xl w-full mx-auto px-8 pt-6 pb-12 flex flex-col">
            <PdfHomeHeader
              activeTab={activeTab}
              searchInputRef={searchInputRef}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />

            {errorMessage && (
              <div className="mb-5 px-4 py-2.5 rounded-xl bg-rose-50/75 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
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
                    <PdfDropHero
                      onOpenFile={handleOpenFile}
                      onCreateBlank={handleCreateBlank}
                      onDropFiles={handleDropFiles}
                      isOpening={isOpening}
                    />
                  )}

                  <PdfToolsStrip
                    searchQuery={searchQuery}
                    onOpenTool={onOpenTool}
                    onOpenAllTools={() => setActiveTab('tools')}
                  />

                  {isLoading ? (
                    <div className="flex items-center justify-center p-14 text-xs text-outline font-medium">
                      Loading recent documents...
                    </div>
                  ) : (
                    <PdfRecentList
                      items={recentItems}
                      searchQuery={searchQuery}
                      onOpenItem={handleOpenItem}
                      onToggleStar={handleToggleStar}
                      onRevealFolder={handleRevealFolder}
                      onDeleteItem={handleDeleteItem}
                    />
                  )}
                </>
              ) : (
                <PdfAllToolsView
                  searchQuery={searchQuery}
                  onOpenTool={onOpenTool}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      <PdfDeleteConfirmModal
        isOpen={Boolean(pendingDeleteItem)}
        item={pendingDeleteItem}
        onClose={() => setPendingDeleteItem(null)}
        onRemoveFromRecents={handleRemoveFromRecents}
        onDeleteFromDisk={handleDeleteFromDisk}
      />
    </div>
  );
};
