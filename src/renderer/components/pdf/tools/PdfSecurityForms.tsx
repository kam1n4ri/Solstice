import React from 'react';
import { Eye, EyeOff, Loader2, Lock, Unlock } from 'lucide-react';

interface PdfProtectFormProps {
  hasFile: boolean;
  isProcessing: boolean;
  password: string;
  setPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  allowPrint: boolean;
  setAllowPrint: (val: boolean) => void;
  allowCopy: boolean;
  setAllowCopy: (val: boolean) => void;
  onProtect: () => void;
}

/** Monochrome password entry form for encrypting a PDF with AES-256. */
export const PdfProtectForm: React.FC<PdfProtectFormProps> = ({
  hasFile,
  isProcessing,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  showPassword,
  setShowPassword,
  allowPrint,
  setAllowPrint,
  allowCopy,
  setAllowCopy,
  onProtect,
}) => {
  const canSubmit = hasFile && !isProcessing && password.length >= 4 && password === confirmPassword;

  return (
    <div className="space-y-3.5">
      <div>
        <label className="text-xs font-semibold text-on-surface block mb-1.5">
          Set Password
        </label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 4 characters"
            className="w-full h-9 px-3 pr-9 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1e24] border border-slate-900/[0.06] dark:border-white/[0.08] text-xs font-mono text-on-surface placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#2b2f3a] transition-colors"
          />
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-on-surface cursor-pointer"
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface block mb-1.5">
          Confirm Password
        </label>
        <input
          type={showPassword ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && canSubmit) onProtect();
          }}
          placeholder="Re-enter password"
          className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1e24] border border-slate-900/[0.06] dark:border-white/[0.08] text-xs font-mono text-on-surface placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#2b2f3a] transition-colors"
        />
      </div>

      <div className="flex items-center gap-4 pt-0.5">
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allowPrint}
            onChange={(e) => setAllowPrint(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-[#141416] dark:accent-white cursor-pointer"
          />
          <span>Allow printing</span>
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allowCopy}
            onChange={(e) => setAllowCopy(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-[#141416] dark:accent-white cursor-pointer"
          />
          <span>Allow copying text</span>
        </label>
      </div>

      <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
        Uses AES-256 encryption locally on your device. Keep a note of your password — encrypted files cannot be recovered without it.
      </p>

      <button
        type="button"
        disabled={!hasFile || isProcessing}
        onClick={onProtect}
        className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-rose-400/20 dark:hover:bg-rose-400/30 text-[#141416] dark:text-white font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 active:scale-[0.99]"
      >
        {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
        <span>{isProcessing ? 'Encrypting PDF...' : 'Protect PDF'}</span>
      </button>
    </div>
  );
};

interface PdfUnlockFormProps {
  hasFile: boolean;
  isProcessing: boolean;
  password: string;
  setPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  onUnlock: () => void;
}

/** Monochrome password entry form for removing PDF password/permission locks. */
export const PdfUnlockForm: React.FC<PdfUnlockFormProps> = ({
  hasFile,
  isProcessing,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  onUnlock,
}) => (
  <div className="space-y-3.5">
    <div>
      <label className="text-xs font-semibold text-on-surface block mb-1.5">
        Current Password{' '}
        <span className="text-slate-400 font-normal">(leave blank if permissions-only)</span>
      </label>
      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && hasFile && !isProcessing) onUnlock();
          }}
          placeholder="Enter PDF password"
          className="w-full h-9 px-3 pr-9 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1e24] border border-slate-900/[0.06] dark:border-white/[0.08] text-xs font-mono text-on-surface placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#2b2f3a] transition-colors"
        />
        <button
          type="button"
          onClick={() => setShowPassword((p) => !p)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-on-surface cursor-pointer"
          title={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>

    <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
      Removes password prompts and editing restrictions into a clean unlocked copy in your Solstice PDFs folder.
    </p>

    <button
      type="button"
      disabled={!hasFile || isProcessing}
      onClick={onUnlock}
      className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-rose-400/20 dark:hover:bg-rose-400/30 text-[#141416] dark:text-white font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 active:scale-[0.99]"
    >
      {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
      <span>{isProcessing ? 'Unlocking PDF...' : 'Unlock PDF'}</span>
    </button>
  </div>
);
