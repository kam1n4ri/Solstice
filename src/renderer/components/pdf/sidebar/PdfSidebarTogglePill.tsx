import React from 'react';
import { PanelLeftOpen } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface PdfSidebarTogglePillProps {
  visible: boolean;
  onOpen: () => void;
}

/** Floating reopen handle anchored to the top-left canvas edge when the sidebar is collapsed. */
export const PdfSidebarTogglePill: React.FC<PdfSidebarTogglePillProps> = ({ visible, onOpen }) => (
  <AnimatePresence>
    {visible && (
      <motion.button
        type="button"
        initial={{ opacity: 0, x: -10, scale: 0.94 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: -10, scale: 0.94 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={onOpen}
        className="no-print absolute top-3 left-3.5 z-30 h-10 px-3 rounded-2xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_8px_24px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] text-slate-600 dark:text-[#c4c4d0] hover:text-on-surface flex items-center gap-1.5 text-xs font-medium cursor-pointer active:scale-[0.97] transition-colors"
        title="Show pages panel"
      >
        <PanelLeftOpen className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Pages</span>
      </motion.button>
    )}
  </AnimatePresence>
);
