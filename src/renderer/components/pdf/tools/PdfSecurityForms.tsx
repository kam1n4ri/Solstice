import React from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

interface PdfProtectFormProps {
  hasFile: boolean;
  isProcessing: boolean;
  password: string;
  setPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  onProtect: () => void;
}

export const PdfProtectForm: React.FC<PdfProtectFormProps> = ({
  hasFile,
  isProcessing,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  showPassword,
  setShowPassword,
  onProtect,
}) => (
  <div className="space-y-3">
    <div>
      <label className="text-xs font-medium text-on-surface block mb-1">Set Password</label>
      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter document password..."
          className="w-full px-3 py-2 pr-9 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-rose-300/70 font-mono"
        />
        <button
          type="button"
          onClick={() => setShowPassword((p) => !p)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
        >
          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>

    <div>
      <label className="text-xs font-medium text-on-surface block mb-1">Confirm Password</label>
      <input
        type={showPassword ? 'text' : 'password'}
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        placeholder="Repeat password..."
        className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-rose-300/70 font-mono"
      />
    </div>

    <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/25 text-[11px] text-on-surface-variant">
      Uses standard AES-256 encryption. Anyone opening this document will be prompted for this password.
    </div>

    <div className="pt-2 border-t border-outline-variant/20 flex justify-end">
      <button
        disabled={!hasFile || isProcessing}
        onClick={onProtect}
        className="px-5 py-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/45 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 font-semibold text-xs disabled:opacity-40 transition-all flex items-center gap-2 cursor-pointer"
      >
        {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        <span>{isProcessing ? 'Encrypting...' : 'Protect Document'}</span>
      </button>
    </div>
  </div>
);

interface PdfUnlockFormProps {
  hasFile: boolean;
  isProcessing: boolean;
  password: string;
  setPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  onUnlock: () => void;
}

export const PdfUnlockForm: React.FC<PdfUnlockFormProps> = ({
  hasFile,
  isProcessing,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  onUnlock,
}) => (
  <div className="space-y-3">
    <div>
      <label className="text-xs font-medium text-on-surface block mb-1">
        Document Password <span className="text-on-surface-variant font-normal">(optional for permission-only locks)</span>
      </label>
      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && hasFile && !isProcessing) onUnlock();
          }}
          placeholder="Enter open or owner password..."
          className="w-full px-3 py-2 pr-9 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-rose-300/70 font-mono"
        />
        <button
          type="button"
          onClick={() => setShowPassword((p) => !p)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
        >
          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>

    <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/25">
      <p className="text-xs font-semibold text-on-surface">Remove Password Protection</p>
      <p className="text-[11px] text-on-surface-variant mt-1">
        Decrypts all streams and strings (AES-256, AES-128, RC4) and saves a clean copy without passwords or restrictions.
      </p>
    </div>

    <div className="pt-2 border-t border-outline-variant/20 flex justify-end">
      <button
        disabled={!hasFile || isProcessing}
        onClick={onUnlock}
        className="px-5 py-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/45 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 font-semibold text-xs disabled:opacity-40 transition-all flex items-center gap-2 cursor-pointer"
      >
        {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        <span>{isProcessing ? 'Unlocking...' : 'Unlock & Save Decrypted Copy'}</span>
      </button>
    </div>
  </div>
);
