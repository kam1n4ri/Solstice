import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { TOOLS_CATALOG } from '@/data/tools';
import { HubHeader } from './HubHeader';
import { HubHomeView } from './HubHomeView';
import { HubSidebar, HubViewId } from './HubSidebar';
import { HubSettingsView } from './settings/HubSettingsView';
import { HubFontView } from './fonts/HubFontView';
import { HubFilesView } from './files/HubFilesView';
import { HubRecipesView } from './recipes/HubRecipesView';
import { HubUpdatesView } from './updates/HubUpdatesView';
import { AbstractCubeIsometricLoader } from '@/components/ui/abstract-cube-isometric-loader';
import { fetchGitHubReleases, checkHasUnseenUpdate } from '@/lib/hub/updatesService';

export const HubView: React.FC = () => {
  const [activeView, setActiveView] = useState<HubViewId>('apps');
  const [viewLoading, setViewLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTools, setActiveTools] = useState<ToolId[]>([]);
  const [recentFiles, setRecentFiles] = useState<RecentFileRecord[]>([]);
  const [hasUnseenUpdate, setHasUnseenUpdate] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const viewTimerRef = useRef<number | null>(null);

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

  const handleSelectView = useCallback(
    (view: HubViewId) => {
      if (view === activeView) return;
      if (viewTimerRef.current) window.clearTimeout(viewTimerRef.current);
      setActiveView(view);
      setViewLoading(true);
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = 0;
      }
      if (view !== 'apps') {
        setSearchQuery('');
      }
      viewTimerRef.current = window.setTimeout(() => {
        setViewLoading(false);
        viewTimerRef.current = null;
      }, 380);
    },
    [activeView]
  );

  useEffect(() => {
    return () => {
      if (viewTimerRef.current) window.clearTimeout(viewTimerRef.current);
    };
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
          className="solstice-inset-canvas flex-1 flex flex-col min-w-0 rounded-2xl border border-outline-variant/25 dark:border-transparent shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_2px_20px_rgba(0,0,0,0.42)] overflow-hidden bg-[#f6f8fb] dark:bg-[#1b1b1e]"
        >
          <HubHeader
            searchQuery={searchQuery}
            onSearchChange={handleHeaderSearchChange}
            activeCount={activeTools.length}
            hideSearch={true}
          />

          <div className="relative flex-1 min-h-0 flex flex-col">
            <div
              className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#f6f8fb] dark:bg-[#1b1b1e] ${
                viewLoading
                  ? 'opacity-100 transition-none'
                  : 'opacity-0 transition-opacity duration-200 ease-out'
              }`}
              aria-hidden={!viewLoading}
            >
              <AbstractCubeIsometricLoader
                dotSize={6}
                gap={4}
                speed={1.15}
                bloom
                className="text-slate-600/80 dark:text-[#a2a2ae]"
              />
            </div>

            <main
              ref={mainScrollRef}
              className={
                activeView === 'recipes'
                  ? 'flex-1 min-h-0 overflow-hidden flex flex-col'
                  : activeView === 'fonts'
                    ? 'flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] flex flex-col'
                    : 'flex-1 overflow-y-auto [scrollbar-gutter:stable] flex flex-col'
              }
            >
              <div
                key={activeView}
                className={
                  activeView === 'fonts' || activeView === 'recipes'
                    ? 'flex-1 min-h-0 flex flex-col'
                    : 'flex-1 flex flex-col'
                }
              >
              {activeView === 'settings' ? (
                <HubSettingsView onOpenUpdates={() => handleSelectView('updates')} />
              ) : activeView === 'updates' ? (
                <HubUpdatesView onUpdateSeen={handleUpdateSeen} />
              ) : activeView === 'recipes' ? (
                <HubRecipesView onLaunchTool={handleLaunchTool} />
              ) : activeView === 'fonts' ? (
                <HubFontView />
              ) : activeView === 'files' ? (
                <HubFilesView onLaunchTool={handleLaunchTool} />
              ) : (
                <HubHomeView
                  searchInputRef={searchInputRef}
                  searchQuery={searchQuery}
                  onSearchChange={handleHeaderSearchChange}
                  onClearSearch={() => setSearchQuery('')}
                  tools={filteredTools}
                  activeTools={activeTools}
                  recentFiles={filteredRecentFiles}
                  onLaunchTool={handleLaunchTool}
                  onViewAllFiles={() => handleSelectView('files')}
                />
              )}
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
};
