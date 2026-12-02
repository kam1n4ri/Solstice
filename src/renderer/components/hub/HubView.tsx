import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { TOOLS_CATALOG } from '@/data/tools';
import { HubHeader } from './HubHeader';
import { HubSidebar, HubViewId } from './HubSidebar';
import { AppGrid } from './AppGrid';
import { HubSettingsView } from './settings/HubSettingsView';
import { HubFontView } from './fonts/HubFontView';
import { HubFilesView } from './files/HubFilesView';
import { HubUpdatesView } from './updates/HubUpdatesView';
import { fetchGitHubReleases, checkHasUnseenUpdate } from '@/lib/hub/updatesService';

export const HubView: React.FC = () => {
  const [activeView, setActiveView] = useState<HubViewId>('apps');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTools, setActiveTools] = useState<ToolId[]>([]);
  const [recentFiles, setRecentFiles] = useState<RecentFileRecord[]>([]);
  const [hasUnseenUpdate, setHasUnseenUpdate] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeView !== 'apps') return;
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
  }, [activeView]);

  const loadRecentFiles = useCallback(() => {
    if (!window.solsticeAPI?.getRecentFiles) return;
    window.solsticeAPI.getRecentFiles().then((list) => setRecentFiles(list || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (activeView === 'apps') {
      loadRecentFiles();
    }
  }, [activeView, loadRecentFiles]);

  useEffect(() => {
    window.addEventListener('focus', loadRecentFiles);
    return () => window.removeEventListener('focus', loadRecentFiles);
  }, [loadRecentFiles]);

  // Check for unseen updates on initial load
  useEffect(() => {
    fetchGitHubReleases().then((releases) => {
      if (releases.length > 0) {
        setHasUnseenUpdate(checkHasUnseenUpdate(releases[0].version));
      }
    }).catch(() => {});
  }, []);

  // Sync active windows on startup, on window focus, and subscribe to IPC state changes
  useEffect(() => {
    const syncActiveTools = () => {
      if (window.solsticeAPI?.getActiveTools) {
        window.solsticeAPI
          .getActiveTools()
          .then((next) => {
            setActiveTools((prev) =>
              prev.length === next.length && prev.every((id, i) => id === next[i])
                ? prev
                : next
            );
          })
          .catch(console.error);
      }
    };

    syncActiveTools();
    window.addEventListener('focus', syncActiveTools);
    const interval = setInterval(syncActiveTools, 3000);

    let unsubscribe: (() => void) | undefined;
    if (window.solsticeAPI?.onToolWindowStateChanged) {
      unsubscribe = window.solsticeAPI.onToolWindowStateChanged((state) => {
        setActiveTools((prev) => {
          if (state.isOpen && !prev.includes(state.toolId)) {
            return [...prev, state.toolId];
          } else if (!state.isOpen && prev.includes(state.toolId)) {
            return prev.filter((id) => id !== state.toolId);
          }
          return prev;
        });
      });
    }

    return () => {
      window.removeEventListener('focus', syncActiveTools);
      clearInterval(interval);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleLaunchTool = useCallback(async (toolId: ToolId, initialPath?: string) => {
    const target = TOOLS_CATALOG.find((t) => t.id === toolId);
    if (target && !target.isAvailable) return;

    if (!window.solsticeAPI?.openToolWindow) {
      console.warn('Solstice IPC API unavailable in standalone browser mode.');
      setActiveTools((prev) => (prev.includes(toolId) ? prev : [...prev, toolId]));
      return;
    }

    try {
      const res = await window.solsticeAPI.openToolWindow(toolId, initialPath);
      if (res.success) {
        setActiveTools((prev) => (prev.includes(toolId) ? prev : [...prev, toolId]));
      }
    } catch (err) {
      console.error('Failed to launch tool window:', err);
    }
  }, []);


  // Filter catalog by search query
  const filteredTools = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return TOOLS_CATALOG;
    return TOOLS_CATALOG.filter(
      (tool) =>
        tool.name.toLowerCase().includes(q) ||
        tool.tagline.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredRecentFiles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return recentFiles;
    return recentFiles.filter(
      (f) => f.fileName.toLowerCase().includes(q) || f.tool.toLowerCase().includes(q)
    );
  }, [recentFiles, searchQuery]);

  const handleUpdateSeen = useCallback(() => {
    setHasUnseenUpdate(false);
  }, []);

  const handleHeaderSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
    if (query.trim()) {
      setActiveView('apps');
    }
  }, []);

  const handleSelectView = useCallback((view: HubViewId) => {
    setActiveView(view);
    if (view !== 'apps') {
      setSearchQuery('');
    }
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden bg-surface-container-low font-sans text-on-surface antialiased select-none flex">
      {/* Left Navigation Sidebar — blended flush with outer shell */}
      <HubSidebar
        activeView={activeView}
        onSelectView={handleSelectView}
        hasUnseenUpdate={hasUnseenUpdate}
      />

      {/* Inset Rounded Workspace Canvas */}
      <div className="flex-1 min-w-0 p-2.5 pl-0 flex">
        <div
          className={`flex-1 flex flex-col min-w-0 rounded-2xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_48px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden ${
            activeView === 'apps' || activeView === 'files'
              ? 'bg-gradient-to-b from-[#fcfdff] via-[#f9fafc] to-[#f4f7fb] dark:from-[#131620] dark:via-[#11141d] dark:to-[#0e1018]'
              : 'bg-surface-container-lowest'
          }`}
        >
          <HubHeader
            searchQuery={searchQuery}
            onSearchChange={handleHeaderSearchChange}
            activeCount={activeTools.length}
            hideSearch={true}
          />

          <main className="flex-1 overflow-y-auto flex flex-col">
            <div key={activeView} className="animate-view-enter flex-1 flex flex-col">
              {activeView === 'settings' ? (
                <HubSettingsView onOpenUpdates={() => handleSelectView('updates')} />
              ) : activeView === 'updates' ? (
                <HubUpdatesView onUpdateSeen={handleUpdateSeen} />
              ) : activeView === 'fonts' ? (
                <HubFontView />
              ) : activeView === 'files' ? (
                <HubFilesView onLaunchTool={handleLaunchTool} />
              ) : (
                <div className="my-auto px-10 py-10 max-w-5xl mx-auto w-full">
                  <div className="flex flex-col items-center text-center mb-9">
                    <h1 className="text-[24px] font-semibold text-on-surface tracking-[-0.02em] mb-6">
                      What would you like to open?
                    </h1>

                    <div className="group/search w-full max-w-2xl relative flex items-center rounded-2xl bg-white dark:bg-[#191d29] border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_1px_3px_rgba(15,23,42,0.03),0_12px_32px_-12px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-slate-900/[0.11] dark:hover:border-white/[0.16] focus-within:border-slate-900/[0.15] dark:focus-within:border-white/[0.22] focus-within:ring-4 focus-within:ring-slate-900/[0.03] dark:focus-within:ring-white/[0.05] transition-all duration-150 overflow-hidden">
                      <Search className="ml-4 text-slate-400 dark:text-slate-500 group-focus-within/search:text-on-surface transition-colors pointer-events-none h-4 w-4 shrink-0" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleHeaderSearchChange(e.target.value)}
                        placeholder="Search apps or recent files..."
                        className="flex-1 h-12 px-3.5 bg-transparent text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 text-[13px] outline-none"
                      />
                      {searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="mr-3 p-1 rounded-lg text-outline hover:text-on-surface transition-colors cursor-pointer outline-none"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <kbd className="pointer-events-none mr-3.5 px-2 py-0.5 rounded-md text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100/90 dark:bg-white/[0.07] border border-slate-200/80 border-b-2 dark:border-white/[0.12] shadow-[0_1px_0_rgba(15,23,42,0.04)]">
                          /
                        </kbd>
                      )}
                    </div>
                  </div>

                  <AppGrid
                    tools={filteredTools}
                    activeTools={activeTools}
                    isSearching={Boolean(searchQuery.trim())}
                    onLaunchTool={handleLaunchTool}
                    recentFiles={filteredRecentFiles}
                    onViewAllFiles={() => handleSelectView('files')}
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};
