import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface ToolbarFontSizeStepperProps {
  currentSize: number;
  inputVal: string;
  setInputVal: (val: string) => void;
  setIsFocused: (focused: boolean) => void;
  handleStepSize: (delta: number) => void;
  commitFontSize: (rawVal: string) => void;
}

export const ToolbarFontSizeStepper: React.FC<ToolbarFontSizeStepperProps> = ({
  currentSize,
  inputVal,
  setInputVal,
  setIsFocused,
  handleStepSize,
  commitFontSize,
}) => {
  return (
    <div className="flex items-center gap-0.5 px-0.5">
      <button
        type="button"
        onClick={() => handleStepSize(-1)}
        title="Decrease font size"
        className="p-1 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
      >
        <Minus className="h-3 w-3" />
      </button>

      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={inputVal}
        onFocus={(e) => {
          setIsFocused(true);
          e.target.select();
        }}
        onBlur={(e) => {
          setIsFocused(false);
          commitFontSize(e.target.value);
        }}
        onChange={(e) => {
          const filtered = e.target.value.replace(/[^0-9]/g, '');
          setInputVal(filtered);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitFontSize(inputVal);
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setInputVal(String(currentSize));
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            handleStepSize(1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            handleStepSize(-1);
          }
        }}
        className="w-8 text-center text-xs font-medium text-on-surface bg-transparent hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] focus:bg-[#f6f8fb] dark:focus:bg-[#1c1c20] rounded-lg py-0.5 focus:outline-none border border-transparent focus:border-outline-variant/40 dark:focus:border-transparent transition-colors"
        title="Font size (type number & press Enter)"
      />

      <button
        type="button"
        onClick={() => handleStepSize(1)}
        title="Increase font size"
        className="p-1 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
      >
        <Plus className="h-3 w-3" />
      </button>
    </div>
  );
};
