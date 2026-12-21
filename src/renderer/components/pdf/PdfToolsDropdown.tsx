import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  EyeOff,
  FileText,
  Grid,
  Hash,
  Image as ImageIcon,
  Layers,
  Loader2,
  Minimize2,
  ScanText,
  Scissors,
  Shield,
  Stamp,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface PdfToolsDropdownProps {
  onOpenTool?: (toolId: string) => void;
  onOpenOrganize?: () => void;
  onOpenInDocs?: () => void;
  isOpeningInDocs?: boolean;
}

/** Monochrome Tools dropdown inside PDF Reader linking cleanly to every standalone utility. */
export const PdfToolsDropdown: React.FC<PdfToolsDropdownProps> = ({
  onOpenTool,
  onOpenOrganize,
  onOpenInDocs,
  isOpeningInDocs = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toolItems = [
    ...(onOpenInDocs
      ? [
          {
            id: 'open-in-docs',
            name: isOpeningInDocs ? 'Opening in Docs...' : 'Open in Docs',
            icon: isOpeningInDocs ? Loader2 : FileText,
            spin: isOpeningInDocs,
            action: () => {
              if (isOpeningInDocs) return;
              setIsOpen(false);
              onOpenInDocs();
            },
          },
        ]
      : []),
    {
      id: 'organize',
      name: 'Organize Pages',
      icon: Grid,
      spin: false,
      action: () => {
        setIsOpen(false);
        onOpenOrganize?.();
      },
    },
    {
      id: 'merge',
      name: 'Merge PDF',
      icon: Layers,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('merge');
      },
    },
    {
      id: 'split',
      name: 'Split PDF',
      icon: Scissors,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('split');
      },
    },
    {
      id: 'compress',
      name: 'Compress PDF',
      icon: Minimize2,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('compress');
      },
    },
    {
      id: 'ocr',
      name: 'Recognize Text (OCR)',
      icon: ScanText,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('ocr');
      },
    },
    {
      id: 'convert',
      name: 'Images & PDF',
      icon: ImageIcon,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('convert');
      },
    },
    {
      id: 'watermark',
      name: 'Watermark PDF',
      icon: Stamp,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('watermark');
      },
    },
    {
      id: 'page-numbers',
      name: 'Page Numbers',
      icon: Hash,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('page-numbers');
      },
    },
    {
      id: 'security',
      name: 'Protect & Unlock',
      icon: Shield,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('security');
      },
    },
    {
      id: 'redact',
      name: 'Redact PDF',
      icon: EyeOff,
      action: () => {
        setIsOpen(false);
        onOpenTool?.('redact');
      },
    },
  ];

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'h-8 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-[0.97]',
          isOpen
            ? 'bg-slate-900/[0.09] text-on-surface dark:bg-[#383842] dark:text-[#f2f2f6]'
            : 'bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-on-surface'
        )}
        title="Open PDF tools"
      >
        <Wrench className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Tools</span>
        <ChevronDown className={cn('w-3 h-3 transition-transform', isOpen && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-[#28282d] rounded-2xl shadow-[0_16px_38px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.56)] border border-slate-900/[0.07] dark:border-transparent p-1.5 z-50"
          >
            {toolItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <React.Fragment key={item.id}>
                  {idx === 3 && (
                    <div className="my-1 mx-2 h-px bg-slate-900/[0.06] dark:bg-white/[0.07]" />
                  )}
                  <button
                    type="button"
                    onClick={item.action}
                    className="w-full px-2.5 py-2 rounded-xl text-left text-xs text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer group"
                  >
                    <Icon
                      className={cn(
                        'w-3.5 h-3.5 text-slate-400 group-hover:text-on-surface transition-colors shrink-0',
                        'spin' in item && item.spin && 'animate-spin'
                      )}
                    />
                    <span className="font-medium">{item.name}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
