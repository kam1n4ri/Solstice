import React from 'react';
import { AlertCircle, Loader2, Plus, Search, X } from 'lucide-react';
import { DocsHomeHeader } from './DocsHomeHeader';
import { DocsRecentList } from './DocsRecentList';
import { DocsDeleteConfirmModal } from './DocsDeleteConfirmModal';
import { DOC_TEMPLATES } from './DocsTemplatesData';
import { useDocsHome, DocsOpenPayload } from './useDocsHome';

export type { DocsOpenPayload };

interface DocsHomeViewProps {
  onOpenDocument: (payload: DocsOpenPayload) => void;
  initialErrorMessage?: string | null;
}

export const DocsHomeView: React.FC<DocsHomeViewProps> = ({
  onOpenDocument,
  initialErrorMessage,
}) => {
  const {
    documents,
    searchQuery,
    setSearchQuery,
    isPreparing,
    preparingId,
    errorMessage,
    setErrorMessage,
    deletingDoc,
    setDeletingDoc,
    handleSelectTemplate,
    handleOpenFilePicker,
    handleOpenRecent,
    handlePromptRemove,
    handleConfirmRemoveFromRecents,
    handleConfirmDeleteFromDisk,
  } = useDocsHome({ onOpenDocument, initialErrorMessage });

  const blankTemplate = DOC_TEMPLATES[0];
  const handleCreateNewBlank = () => {
    if (blankTemplate) {
      handleSelectTemplate(blankTemplate);
    }
  };

  return (
    <div className="min-h-screen bg-surface-container-low font-sans text-on-surface antialiased select-none p-2.5 flex flex-col animate-in fade-in duration-150 ease-out">
      <div className="flex-1 flex flex-col min-w-0 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_48px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden">
        <DocsHomeHeader
          onNewDocument={handleCreateNewBlank}
          onOpenFile={handleOpenFilePicker}
          isPreparing={isPreparing}
          preparingBlank={isPreparing && preparingId === blankTemplate?.id}
        />

        <main className="flex-1 overflow-y-auto">
          <div className="px-7 pt-8 pb-12 max-w-4xl mx-auto w-full">
            {/* Calm Centered Search Hero */}
            <div className="flex flex-col items-center text-center mb-9">
              <h1 className="text-lg font-medium text-on-surface-variant tracking-tight mb-4">
                Your documents
              </h1>

              <div className="w-full max-w-xl relative flex items-center">
                <Search className="absolute left-3.5 text-outline pointer-events-none h-4 w-4" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search documents by title, format, or text..."
                  className="w-full h-11 pl-10 pr-9 rounded-2xl bg-surface-container-low/80 dark:bg-surface-container/70 text-on-surface placeholder:text-outline text-xs border border-outline-variant/30 dark:border-white/[0.09] shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] focus:outline-none focus:bg-surface-container-lowest dark:focus:bg-surface-container focus:border-outline-variant/70 dark:focus:border-white/20 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 p-1 rounded-lg text-outline hover:text-on-surface transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Starter Pills */}
              {!searchQuery.trim() && (
                <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
                  {DOC_TEMPLATES.map((tmpl) => {
                    const isItemPreparing = isPreparing && preparingId === tmpl.id;
                    const IconComp = tmpl.icon;
                    return (
                      <button
                        key={tmpl.id}
                        type="button"
                        disabled={isPreparing}
                        onClick={() => handleSelectTemplate(tmpl)}
                        title={tmpl.description}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-surface-container-low/70 dark:bg-surface-container/65 text-on-surface-variant hover:text-on-surface hover:bg-surface-container dark:hover:bg-surface-container-high border border-outline-variant/25 dark:border-white/[0.08] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isItemPreparing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600/80 dark:text-blue-400" />
                        ) : tmpl.id === 'blank' ? (
                          <Plus className="h-3.5 w-3.5 text-blue-600/85 dark:text-blue-400" />
                        ) : (
                          <IconComp className="h-3.5 w-3.5 text-outline" />
                        )}
                        <span>{isItemPreparing ? 'Creating...' : tmpl.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {errorMessage && (
              <div className="mb-5 px-4 py-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="h-4 w-4 shrink-0" />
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

            <DocsRecentList
              documents={documents}
              searchQuery={searchQuery}
              onOpenDocument={handleOpenRecent}
              onRemoveDocument={handlePromptRemove}
              onOpenFilePicker={handleOpenFilePicker}
              onCreateNew={handleCreateNewBlank}
              onClearSearch={() => setSearchQuery('')}
              isPreparing={isPreparing}
              preparingId={preparingId}
            />
          </div>
        </main>
      </div>

      <DocsDeleteConfirmModal
        isOpen={Boolean(deletingDoc)}
        doc={deletingDoc}
        onClose={() => setDeletingDoc(null)}
        onRemoveFromRecents={handleConfirmRemoveFromRecents}
        onDeleteFromDisk={handleConfirmDeleteFromDisk}
      />
    </div>
  );
};
