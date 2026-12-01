import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
      {/* Left Navigation Rail */}
      <HubSidebar
        activeView={activeView}
        onSelectView={handleSelectView}
        hasUnseenUpdate={hasUnseenUpdate}
      />

      {/* Inset Rounded Workspace Canvas */}
      <div className="flex-1 min-w-0 p-2.5 pl-0 flex">
        <div className="flex-1 flex flex-col min-w-0 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_48px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden">
          <HubHeader
            searchQuery={searchQuery}
            onSearchChange={handleHeaderSearchChange}
            activeCount={activeTools.length}
            hideSearch={true}
          />

          <main className="flex-1 overflow-y-auto">
            <div key={activeView} className="animate-view-enter">
              {activeView === 'settings' ? (
                <HubSettingsView onOpenUpdates={() => handleSelectView('updates')} />
              ) : activeView === 'updates' ? (
                <HubUpdatesView onUpdateSeen={handleUpdateSeen} />
              ) : activeView === 'fonts' ? (
                <HubFontView />
              ) : activeView === 'files' ? (
                <HubFilesView onLaunchTool={handleLaunchTool} />
              ) : (
                <div className="px-7 pt-8 pb-12 max-w-5xl mx-auto w-full">
                  <div className="flex flex-col items-center text-center mb-9">
                    <div className="flex items-baseline select-none mb-2">
                      <span className="text-2xl font-bold tracking-tight text-on-surface">
                        Solstice
                      </span>
                    </div>
                    <h1 className="text-lg font-medium text-on-surface-variant tracking-tight mb-5">
                      What would you like to open?
                    </h1>

                    <div className="w-full max-w-xl relative flex items-center">
                      <Search className="absolute left-3.5 text-outline pointer-events-none h-4 w-4" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleHeaderSearchChange(e.target.value)}
                        placeholder="Search apps or recent files..."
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
