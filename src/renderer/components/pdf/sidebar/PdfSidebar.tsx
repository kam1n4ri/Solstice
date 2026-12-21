import React, { useState, useCallback, useEffect, useRef } from 'react';
import { LayoutGrid, ListTree, BookmarkX, PanelLeftClose } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PDFDocumentProxy, PDFPageProxy } from '../pdfjsSetup';
import { PdfThumbnailItem } from './PdfThumbnailItem';
import { PdfOutlineItem, OutlineNode } from './PdfOutlineItem';

interface PdfSidebarProps {
  isOpen: boolean;
  width: number;
  onResize: (newWidth: number) => void;
  onCollapse: () => void;
  numPages: number;
  currentPage: number;
  getPage: (pageNumber: number) => Promise<PDFPageProxy>;
  doc: PDFDocumentProxy | null;
  outline: OutlineNode[] | null;
  onJumpToPage: (pageNumber: number) => void;
}

const PdfSidebarComponent: React.FC<PdfSidebarProps> = ({
  isOpen,
  width,
  onResize,
  onCollapse,
  numPages,
  currentPage,
  getPage,
  doc,
  outline,
  onJumpToPage,
}) => {
  const [activeTab, setActiveTab] = useState<'thumbnails' | 'outline'>('thumbnails');
  const [liveWidth, setLiveWidth] = useState<number>(width);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLiveWidth(width);
  }, [width]);

  const pageNumbers = Array.from({ length: numPages }, (_, i) => i + 1);
  const thumbnailWidth = Math.max(90, Math.min(300, liveWidth - 52));

  // Keep the active thumbnail centered/visible in the sidebar when scrolling the document
  useEffect(() => {
    if (!isOpen || activeTab !== 'thumbnails') return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const rafId = requestAnimationFrame(() => {
      const thumbEl = container.querySelector<HTMLElement>(`[data-thumb-page="${currentPage}"]`);
      if (!thumbEl) return;

      const viewTop = container.scrollTop;
      const viewBottom = viewTop + container.clientHeight;
      const elTop = thumbEl.offsetTop;
      const elBottom = elTop + thumbEl.offsetHeight;

      if (elTop < viewTop + 14 || elBottom > viewBottom - 14) {
        const centeredTop = Math.max(
          0,
          elTop - container.clientHeight / 2 + thumbEl.offsetHeight / 2
        );
        container.scrollTo({ top: centeredTop, behavior: 'smooth' });
      }
    });

    return () => cancelAnimationFrame(rafId);
  }, [currentPage, isOpen, activeTab]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsResizing(true);
      const startX = e.clientX;
      const startWidth = liveWidth;
      let latestWidth = startWidth;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        latestWidth = Math.max(180, Math.min(360, startWidth + delta));
        setLiveWidth(latestWidth);
      };

      const handleMouseUp = () => {
        setIsResizing(false);
        onResize(latestWidth);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [liveWidth, onResize]
  );

  return (
    <motion.div
      initial={false}
      animate={{
        width: isOpen ? liveWidth + 12 : 0,
        opacity: isOpen ? 1 : 0,
      }}
      transition={
        isResizing
          ? { duration: 0 }
          : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
      }
      className="h-full shrink-0 overflow-hidden z-10 relative"
      aria-hidden={!isOpen}
    >
      <aside
        style={{ width: `${liveWidth}px` }}
        className="my-2.5 ml-2.5 h-[calc(100%-20px)] rounded-2xl border border-slate-900/[0.06] dark:border-transparent bg-white dark:bg-[#252529] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.38)] flex flex-col shrink-0 relative select-none overflow-hidden"
      >
        {/* 1. Integrated Tab Switcher + Sidebar Collapse */}
        <div className="p-2 border-b border-slate-900/[0.05] dark:border-white/[0.06] flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] flex-1 relative">
            {(
              [
                { id: 'thumbnails', label: 'Pages', icon: LayoutGrid },
                { id: 'outline', label: 'Outline', icon: ListTree },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex-1 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer z-10 ${
                    isActive
                      ? 'text-on-surface font-semibold'
                      : 'text-slate-500 hover:text-on-surface font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="pdf-sidebar-tab-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-[#35353d] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none -z-10"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onCollapse}
            className="h-7 w-7 rounded-xl text-slate-400 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-[0.95]"
            title="Hide pages panel"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2. Smooth Animated Content Body */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-2.5 custom-scrollbar">
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'thumbnails' ? (
              <motion.div
                key="thumbnails"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="flex flex-col gap-2 items-center"
              >
                {pageNumbers.map((pageNum) => (
                  <PdfThumbnailItem
                    key={pageNum}
                    pageNumber={pageNum}
                    getPage={getPage}
                    isSelected={pageNum === currentPage}
                    onSelect={(p) => onJumpToPage(p)}
                    previewWidth={thumbnailWidth}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="outline"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
              >
                {!outline || outline.length === 0 || !doc ? (
                  <div className="p-6 text-center flex flex-col items-center justify-center text-outline">
                    <BookmarkX className="w-8 h-8 text-outline/50 mb-2" />
                    <p className="text-xs font-medium text-on-surface-variant">No bookmarks found</p>
                    <p className="text-[11px] text-outline mt-0.5">
                      This document does not contain an embedded table of contents.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {outline.map((item, idx) => (
                      <PdfOutlineItem
                        key={`${item.title}-${idx}`}
                        item={item}
                        doc={doc}
                        onJumpToPage={onJumpToPage}
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Draggable resize edge */}
        <div
          onMouseDown={handleMouseDown}
          className="absolute top-0 right-0 w-2 h-full cursor-col-resize z-20 group flex justify-end select-none"
          title="Drag edge to resize sidebar"
        >
          <div className="w-[2px] h-full bg-transparent group-hover:bg-slate-300/80 group-active:bg-slate-400/80 transition-colors" />
        </div>
      </aside>
    </motion.div>
  );
};

export const PdfSidebar = React.memo(PdfSidebarComponent);
