import React from 'react';
import { DeskSheet } from './WhiteboardDeskData';

export const ArchitectureIllustration: React.FC = () => (
  <svg viewBox="0 0 240 130" className="w-full h-full select-none" fill="none">
    <rect
      x="20"
      y="45"
      width="62"
      height="34"
      rx="6"
      className="fill-surface-container-lowest stroke-on-surface-variant"
      strokeWidth="1.8"
    />
    <text
      x="51"
      y="66"
      fontSize="9"
      fontWeight="600"
      textAnchor="middle"
      fontFamily="sans-serif"
      className="fill-on-surface"
    >
      API Gate
    </text>

    <path
      d="M 82 62 C 100 62, 95 48, 114 48"
      className="stroke-amber-600 dark:stroke-amber-400"
      strokeWidth="2.2"
      strokeLinecap="round"
    />

    <rect
      x="114"
      y="32"
      width="60"
      height="34"
      rx="6"
      className="fill-amber-100/80 dark:fill-amber-950/60 stroke-amber-600 dark:stroke-amber-400"
      strokeWidth="1.8"
    />
    <text
      x="144"
      y="53"
      fontSize="9"
      fontWeight="600"
      textAnchor="middle"
      fontFamily="sans-serif"
      className="fill-amber-900 dark:fill-amber-200"
    >
      Sync Bus
    </text>

    <path
      d="M 174 50 C 190 50, 185 70, 196 70"
      className="stroke-amber-600 dark:stroke-amber-400"
      strokeWidth="2.2"
      strokeLinecap="round"
    />

    <g transform="translate(196, 56)">
      <path
        d="M 0 6 L 0 20 C 0 25, 28 25, 28 20 L 28 6 Z"
        className="fill-surface-container-lowest stroke-on-surface-variant"
        strokeWidth="1.8"
      />
      <ellipse
        cx="14"
        cy="6"
        rx="14"
        ry="5.5"
        className="fill-surface-container-lowest stroke-on-surface-variant"
        strokeWidth="1.8"
      />
      <text
        x="14"
        y="17"
        fontSize="7.5"
        fontWeight="600"
        textAnchor="middle"
        fontFamily="sans-serif"
        className="fill-on-surface"
      >
        SQLite
      </text>
    </g>
  </svg>
);

export const WireframeIllustration: React.FC = () => (
  <svg viewBox="0 0 240 130" className="w-full h-full select-none" fill="none">
    <g transform="translate(48, 14)">
      <rect
        width="44"
        height="88"
        rx="8"
        className="fill-surface-container-lowest stroke-on-surface-variant"
        strokeWidth="1.8"
      />
      <circle cx="22" cy="38" r="11" className="stroke-outline" strokeWidth="1.5" strokeDasharray="3 3" />
      <rect x="8" y="70" width="28" height="9" rx="4.5" className="fill-amber-400/80 dark:fill-amber-500/70" />
    </g>

    <path
      d="M 98 58 C 114 58, 120 44, 134 44"
      className="stroke-outline"
      strokeWidth="1.8"
      strokeDasharray="4 4"
      strokeLinecap="round"
    />
    <polygon points="132,40 138,44 132,48" className="fill-outline" />

    <g transform="translate(142, 14)">
      <rect
        width="44"
        height="88"
        rx="8"
        className="fill-surface-container-lowest stroke-on-surface-variant"
        strokeWidth="1.8"
      />
      <rect x="7" y="10" width="30" height="9" rx="3" className="fill-emerald-200/80 dark:fill-emerald-900/60" />
      <rect x="7" y="26" width="30" height="34" rx="4" className="fill-surface-container" />
      <circle cx="22" cy="74" r="5" className="stroke-outline-variant" strokeWidth="1.5" />
    </g>
  </svg>
);

export const RetroIllustration: React.FC = () => (
  <svg viewBox="0 0 240 130" className="w-full h-full select-none" fill="none">
    <g transform="translate(34, 26) rotate(-4)">
      <rect
        width="42"
        height="44"
        rx="4"
        className="fill-emerald-100/90 dark:fill-emerald-950/60 stroke-emerald-600/80 dark:stroke-emerald-400/80"
        strokeWidth="1.6"
      />
      <line x1="7" y1="12" x2="35" y2="12" className="stroke-emerald-700/70 dark:stroke-emerald-300/80" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="20" x2="35" y2="20" className="stroke-emerald-700/70 dark:stroke-emerald-300/80" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="28" x2="24" y2="28" className="stroke-emerald-700/70 dark:stroke-emerald-300/80" strokeWidth="1.4" strokeLinecap="round" />
    </g>

    <g transform="translate(94, 26)">
      <rect
        width="42"
        height="44"
        rx="4"
        className="fill-rose-100/90 dark:fill-rose-950/60 stroke-rose-500/80 dark:stroke-rose-400/80"
        strokeWidth="1.6"
      />
      <line x1="7" y1="12" x2="35" y2="12" className="stroke-rose-600/70 dark:stroke-rose-300/80" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="20" x2="35" y2="20" className="stroke-rose-600/70 dark:stroke-rose-300/80" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="28" x2="26" y2="28" className="stroke-rose-600/70 dark:stroke-rose-300/80" strokeWidth="1.4" strokeLinecap="round" />
    </g>

    <g transform="translate(154, 24) rotate(4)">
      <rect
        width="42"
        height="44"
        rx="4"
        className="fill-amber-100/90 dark:fill-amber-950/60 stroke-amber-600/80 dark:stroke-amber-400/80"
        strokeWidth="1.6"
      />
      <line x1="7" y1="12" x2="35" y2="12" className="stroke-amber-700/70 dark:stroke-amber-300/80" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="20" x2="28" y2="20" className="stroke-amber-700/70 dark:stroke-amber-300/80" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="32" cy="30" r="4" className="fill-amber-500/80 dark:fill-amber-400/80" />
    </g>

    <path d="M 82 80 C 114 88, 138 88, 160 80" className="stroke-amber-600/80 dark:stroke-amber-400/80" strokeWidth="2.2" strokeLinecap="round" />

    <text
      x="122"
      y="108"
      fontSize="13"
      fontWeight="700"
      textAnchor="middle"
      className="font-caveat fill-amber-700 dark:fill-amber-300"
    >
      voting dots!
    </text>
  </svg>
);

export const NapkinMathIllustration: React.FC = () => (
  <svg viewBox="0 0 240 130" className="w-full h-full select-none" fill="none">
    <text
      x="118"
      y="24"
      fontSize="12.5"
      fontWeight="700"
      textAnchor="middle"
      className="font-caveat fill-on-surface"
    >
      APY = (1 + r/n)ⁿ - 1
    </text>
    <text
      x="118"
      y="39"
      fontSize="11.5"
      fontWeight="700"
      textAnchor="middle"
      className="font-caveat fill-amber-700 dark:fill-amber-300"
    >
      exponential growth curve
    </text>

    <path d="M 32 54 L 32 108 L 208 108" className="stroke-on-surface-variant" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M 32 106 C 90 106, 142 98, 206 56"
      className="stroke-amber-600 dark:stroke-amber-400"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle cx="156" cy="82" r="4.5" className="fill-amber-800 dark:fill-amber-300" />
  </svg>
);

export const FreeformIllustration: React.FC = () => (
  <svg viewBox="0 0 240 130" className="w-full h-full select-none" fill="none">
    <g transform="translate(36, 32)">
      <circle
        cx="28"
        cy="28"
        r="22"
        className="stroke-sky-600/80 dark:stroke-sky-400/80 fill-sky-50/80 dark:fill-sky-950/50"
        strokeWidth="2"
      />
      <path d="M 52 28 C 76 28, 76 44, 98 44" className="stroke-outline" strokeWidth="2" strokeDasharray="3 3" />
      <rect
        x="100"
        y="24"
        width="40"
        height="40"
        rx="6"
        className="stroke-violet-600/80 dark:stroke-violet-400/80 fill-violet-50/80 dark:fill-violet-950/50"
        strokeWidth="2"
      />
      <path d="M 120 74 C 95 90, 60 85, 45 60" className="stroke-amber-500/85 dark:stroke-amber-400/85" strokeWidth="2" strokeLinecap="round" />
    </g>
  </svg>
);

export const DeskIllustrationPreview: React.FC<{ kind: DeskSheet['illustration'] }> = ({ kind }) => {
  switch (kind) {
    case 'architecture':
      return <ArchitectureIllustration />;
    case 'wireframe':
      return <WireframeIllustration />;
    case 'retro':
      return <RetroIllustration />;
    case 'napkin-math':
      return <NapkinMathIllustration />;
    default:
      return <FreeformIllustration />;
  }
};
