import React from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import { WhiteboardHomeHeader } from './WhiteboardHomeHeader';
import { WhiteboardDeskHero } from './WhiteboardDeskHero';
import { WhiteboardTemplatesView } from './WhiteboardTemplatesView';
import { WhiteboardDeskGrid } from './WhiteboardDeskGrid';
import { WhiteboardDeleteConfirmModal } from './WhiteboardDeleteConfirmModal';
import { useWhiteboardHome } from './useWhiteboardHome';
import type { WhiteboardInitialData } from '../WhiteboardConstants';

export type WhiteboardOpenPayload = WhiteboardInitialData;

interface WhiteboardHomeViewProps {
  onOpenBoard: (payload: WhiteboardInitialData) => void;
  initialErrorMessage?: string | null;
  disableFileDrop?: boolean;
}

export const WhiteboardHomeView: React.FC<WhiteboardHomeViewProps> = ({
  onOpenBoard,
  initialErrorMessage,
  disableFileDrop = false,
}) => {
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    recentSheets,
    errorToast,
    setErrorToast,
    pendingDeleteSheet,
    setPendingDeleteSheet,
    isLoading,
    fileInputRef,
    handleCreateBlank,
    handleSelectTemplate,
    handleBrowseNative,
    handleOpenFromFile,
    handleOpenSheet,
    handleConfirmRemoveFromRecents,
    handleConfirmDeleteFromDisk,
  } = useWhiteboardHome({ onOpenBoard, initialErrorMessage, disableFileDrop });

  const filteredSheets = recentSheets.filter((sheet) =>
    sheet.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const showFilterInput =
    activeTab === 'templates' || recentSheets.length > 0 || Boolean(searchQuery.trim());

  return (
    <div className="min-h-screen bg-surface-container-low font-sans text-on-surface select-none p-2.5 flex flex-col animate-in fade-in duration-150">
      <div className="flex-1 flex flex-col min-w-0 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_48px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden bg-[radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:24px_24px]">
        <WhiteboardHomeHeader
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setSearchQuery('');
          }}
          onOpenFile={handleBrowseNative}
          onCreateBlank={handleCreateBlank}
        />

        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-7 pt-6 pb-12 max-w-5xl w-full mx-auto">
            {errorToast && (
              <div className="mb-6 px-4 py-2.5 rounded-xl bg-rose-50/75 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{errorToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorToast(null)}
                  className="p-0.5 rounded-md hover:bg-rose-100/70 dark:hover:bg-rose-900/40 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div key={activeTab} className="animate-view-enter">
              {activeTab === 'boards' ? (
                <>
                  <WhiteboardDeskHero
                    onCreateBlank={handleCreateBlank}
                    onOpenFromFile={handleOpenFromFile}
                    onBrowseNative={handleBrowseNative}
                  />

                  <section className="w-full">
                    <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="font-caveat text-xl font-semibold text-on-surface-variant leading-none">
                        recent boards
                      </span>

                      {showFilterInput && (
                        <div className="relative w-full sm:w-56">
                          <Search className="w-3.5 h-3.5 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search boards..."
                            className="w-full h-8 pl-8 pr-7 rounded-full bg-surface-container-low/80 border border-outline-variant/25 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-amber-300/70 dark:focus:border-amber-700/60 transition-all"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => setSearchQuery('')}
                              aria-label="Clear search"
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-outline hover:text-on-surface transition-colors cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isLoading ? (
                      <div className="flex items-center justify-center p-12 text-xs text-outline font-medium">
                        Loading boards...
                      </div>
                    ) : (
                      <WhiteboardDeskGrid
                        sheets={filteredSheets}
                        hasQuery={Boolean(searchQuery.trim())}
                        onOpenSheet={handleOpenSheet}
                        onDeleteSheet={(s) => setPendingDeleteSheet(s)}
                        onCreateBlank={handleCreateBlank}
                      />
                    )}
                  </section>
                </>
              ) : (
                <>
                  <div className="pt-2 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h1 className="text-lg font-semibold text-on-surface tracking-tight">
                      Starter templates
                    </h1>

                    <div className="relative w-full sm:w-60">
                      <Search className="w-3.5 h-3.5 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search templates..."
                        className="w-full h-8 pl-8 pr-7 rounded-full bg-surface-container-low/80 border border-outline-variant/25 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-amber-300/70 dark:focus:border-amber-700/60 transition-all"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-outline hover:text-on-surface transition-colors cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <WhiteboardTemplatesView
                    searchQuery={searchQuery}
                    onCreateBlank={handleCreateBlank}
                    onSelectTemplate={handleSelectTemplate}
                  />
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Hidden Fallback File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.tldr,.json,.solstice"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleOpenFromFile(f);
          e.target.value = '';
        }}
      />

      <WhiteboardDeleteConfirmModal
        sheet={pendingDeleteSheet}
        onClose={() => setPendingDeleteSheet(null)}
        onRemoveFromRecents={handleConfirmRemoveFromRecents}
        onDeleteFromDisk={handleConfirmDeleteFromDisk}
      />
    </div>
  );
};
