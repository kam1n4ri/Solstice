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
    <div className="min-h-screen bg-surface-container-low flex flex-col items-center justify-center p-6 font-sans text-on-surface select-none">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl bg-surface-container-lowest border border-outline-variant/30 shadow-xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50/85 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-on-surface">Protected PDF</h2>
            <p className="text-xs text-on-surface-variant mt-0.5 truncate" title={fileName}>
              Enter the password to view {fileName}.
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
              className="w-full px-3 py-2 pr-9 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-rose-300/70 focus:bg-surface-container-lowest transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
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

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/15">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            type="submit"
            disabled={!password}
            className="px-4 py-1.5 rounded-full text-xs font-semibold bg-rose-50/90 dark:bg-rose-950/45 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 border border-rose-200/70 dark:border-rose-800/50 transition-colors cursor-pointer disabled:opacity-40"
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
  <div className="min-h-screen bg-surface-container-low flex flex-col items-center justify-center p-8 text-center font-sans text-on-surface">
    <div className="w-12 h-12 rounded-2xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/40 flex items-center justify-center text-rose-600 dark:text-rose-300 mb-3">
      <AlertCircle className="w-6 h-6" />
    </div>
    <h2 className="text-sm font-semibold text-on-surface">Failed to Open PDF Document</h2>
    <p className="text-xs text-on-surface-variant mt-1 max-w-md">{error}</p>
    <button
      onClick={onBackToHome}
      className="mt-4 px-4 py-2 rounded-full border border-outline-variant/30 bg-surface-container-lowest text-xs font-medium text-on-surface hover:bg-surface-container transition-all cursor-pointer"
    >
      Return to PDF Home
    </button>
  </div>
);
