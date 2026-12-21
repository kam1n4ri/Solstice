import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowLeft, AlertCircle } from 'lucide-react';

interface PdfPasswordPromptProps {
  fileName: string;
  incorrect: boolean;
  onSubmit: (password: string) => void;
  onBackToHome: () => void;
}

export const PdfPasswordPrompt: React.FC<PdfPasswordPromptProps> = ({
  fileName,
  incorrect,
  onSubmit,
  onBackToHome,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    onSubmit(password);
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col items-center justify-center p-6 font-sans text-on-surface select-none">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.12)] dark:shadow-[0_20px_48px_rgba(0,0,0,0.55)] p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-slate-600 dark:text-[#d4d4dc] flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-on-surface">Protected PDF</h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate" title={fileName}>
              Enter the password to open {fileName}.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Document password..."
              className="w-full h-9 px-3 pr-9 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-[#787884] focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-on-surface cursor-pointer"
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          {incorrect && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400">
              Incorrect password. Please try again.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.05] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-medium text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            type="submit"
            disabled={!password}
            className="h-9 px-4 rounded-xl text-xs font-medium bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] transition-colors cursor-pointer disabled:opacity-40"
          >
            Unlock &amp; Open
          </button>
        </div>
      </form>
    </div>
  );
};

interface PdfErrorViewProps {
  error: string;
  onBackToHome: () => void;
}

export const PdfErrorView: React.FC<PdfErrorViewProps> = ({ error, onBackToHome }) => (
  <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col items-center justify-center p-8 text-center font-sans text-on-surface">
    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent flex items-center justify-center text-slate-600 dark:text-[#d4d4dc] mb-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.34)]">
      <AlertCircle className="w-5 h-5" />
    </div>
    <h2 className="text-sm font-semibold text-on-surface">Failed to Open PDF</h2>
    <p className="text-xs text-slate-500 dark:text-[#9696a2] mt-1 max-w-md">{error}</p>
    <button
      onClick={onBackToHome}
      className="mt-4 h-9 px-4 rounded-xl bg-white dark:bg-[#2c2c33] shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-none text-xs font-medium text-on-surface hover:bg-slate-50 dark:hover:bg-[#36363f] transition-all cursor-pointer"
    >
      Return to PDF Home
    </button>
  </div>
);
