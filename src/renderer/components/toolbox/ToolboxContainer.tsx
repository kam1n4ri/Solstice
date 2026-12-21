import React, { useEffect, useState } from 'react';
import { ToolboxSidebar, ToolboxRouteId } from './ToolboxSidebar';
import { ToolboxDirectoryView } from './ToolboxDirectoryView';
import { LectureCaptureView } from './lecture/LectureCaptureView';
import { VideoDownloaderView } from './downloader/VideoDownloaderView';
import { PhotoDownloaderView } from './photos/PhotoDownloaderView';
import { FileConverterView } from './converter/FileConverterView';
import { ToolboxHistoryView } from './history/ToolboxHistoryView';

export const ToolboxContainer: React.FC = () => {
  const [activeRoute, setActiveRoute] = useState<ToolboxRouteId>('home');

  useEffect(() => {
    document.title = 'Solstice — Toolbox';
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-surface-container-low text-on-surface antialiased select-none">
      <ToolboxSidebar activeRoute={activeRoute} onSelectRoute={setActiveRoute} />

      <div className="flex-1 min-w-0 p-2.5 pl-0 flex">
        <main className="flex-1 min-w-0 h-full rounded-2xl bg-[#f6f8fb] dark:bg-[#1b1b1e] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_2px_20px_rgba(0,0,0,0.42)] overflow-hidden flex flex-col">
          {activeRoute === 'home' && (
            <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable]">
              <ToolboxDirectoryView onOpenTool={setActiveRoute} />
            </div>
          )}
          {activeRoute === 'file-converter' && (
            <FileConverterView onBack={() => setActiveRoute('home')} />
          )}
          {activeRoute === 'video-downloader' && (
            <VideoDownloaderView onBack={() => setActiveRoute('home')} />
          )}
          {activeRoute === 'photo-downloader' && (
            <PhotoDownloaderView onBack={() => setActiveRoute('home')} />
          )}
          {activeRoute === 'lecture-capture' && (
            <LectureCaptureView onBack={() => setActiveRoute('home')} />
          )}
          {activeRoute === 'history' && (
            <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable]">
              <ToolboxHistoryView />
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
