# Solstice — Design System & Visual Language

> **Mandatory Reference**: Every screen built for Solstice (Hub, PDF, Docs, Whiteboard, Photo, and future apps) MUST match this design system. Look at `src/renderer/components/hub/` before designing any new view.

---

## 1. Core Surface Hierarchy (Light Mode & Native Matte Graphite Dark Mode)

> **Dark Mode Blueprint (Solstice Photo Discipline)**: Never put faint white outlines (`border-white/10`) around cards, buttons, or inputs in Dark Mode. Separate layers purely through crisp neutral matte graphite luminance steps (`#141416` -> `#1b1b1e` -> `#252529` -> `#2f2f36`) plus soft dark shadows.

| Layer | Light Mode | Dark Mode (Matte Graphite) | Usage |
| :--- | :--- | :--- | :--- |
| **Outer App Rail / Sidebar** | `bg-surface-container-low` (`#f3f4f6` family) | `#141416` | Left navigation rail behind the inset canvas |
| **Inset Workspace Canvas** | `#f6f8fb` (`border-outline-variant/25`) | `#1b1b1e` (`dark:border-transparent`) | Rounded inset container (`rounded-2xl`) |
| **Elevated Cards & Controls** | `#ffffff` (`bg-surface-container-lowest`) | `#252529` (`dark:border-transparent`) | Content cards, search inputs, preview containers, modals |
| **Pill Buttons & Active Pills** | `#ffffff` / `rgba(15,23,42,0.045)` | `#2a2a30` -> hover `#34343c` | Active sidebar pill, toolbar actions, segmented active tabs |
| **Recessed Wells & Tracks** | `#f6f8fb` | `#1c1c20` | Recessed inputs, specimen trays, segmented control tracks |
| **Primary Ink** | `#141416` (`text-on-surface`) | `#f2f2f6` (`text-on-surface`) | Headings, active navigation labels, card titles |
| **Muted Text & Counts** | `text-slate-500` / `text-slate-400` | `#9a9aa6` / `#7a7a86` | Subtitles, counts, file sizes, timestamps |

---

## 2. Studio Color Accents (Strict Rule: Never Paint Chrome Colored!)

Each studio owns a soft matte pastel family derived from Hub's `SpinRingStats` and `GlassFolder`:

- **Docs**: `#edf4fd` -> `#dfebfb` -> `#cedff8` -> `#bfd4f5` (Stage: `#f4f7fc`)
- **PDF**: `#fdf0f3` -> `#fae0e7` -> `#f5ced9` -> `#eebcc9` (Stage: `#fcf7f9`)
- **Whiteboard**: `#fdf6e8` -> `#f8ebd0` -> `#f3deb7` -> `#ecd09e` (Stage: `#fdfaf5`)
- **Photo**: `#f5effd` -> `#eadffb` -> `#ddd0f8` -> `#cfbef4` (Stage: `#f6f3fc`)

**How studio colors ARE used**:
- On the **`Solstice <app>` brand wordmark** (`pdf` in warm dusty rose `#c26a85`, `docs` in soft blue, `whiteboard` in warm amber, `photo` in soft plum/fuchsia).
- As **matte card / hero backdrops** or **recessed preview stages** (e.g. a soft `#fdf0f3 -> #f5ced9` matte hero card or `#fcf7f9` thumbnail stage behind a crisp white PDF sheet).
- As tiny subtle accents inside miniature document illustrations.

**How studio colors are NEVER used**:
- **NEVER** put `border-rose-200`, `border-blue-200`, or colored outlines on buttons, cards, or inputs.
- **NEVER** color sidebar navigation icons (`Home`, `Tools`, etc.), toolbar buttons, or action icons in bright pink/blue/green — keep UI chrome icons clean monochrome slate/ink (`text-on-surface` / `text-slate-500`).
- **NEVER** wrap 7 tools in 7 colored icon boxes (`w-8 h-8 rounded-xl bg-rose-50 text-rose-600`).

---

## 3. Forbidden vs. Preferred Patterns

### Buttons
- **Do NOT** use bordered colored buttons (`bg-rose-50 border-rose-200 text-rose-700`) or generic pill (`rounded-full`) CTA buttons.
- **Preferred Action Buttons (Hub style)**:
  - **On neutral light/white canvas**: Crisp elevated `rounded-xl` buttons (`h-9 px-3.5 rounded-xl bg-surface-container-lowest text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-outline-variant/25 hover:bg-white active:scale-[0.98]`), OR clean borderless subtle fill (`bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-on-surface rounded-xl`, e.g., `Resume ->`).
  - **On pastel matte hero cards**: Borderless crisp frosted/white buttons (`bg-white/90 hover:bg-white text-[#141416] shadow-[0_2px_8px_rgba(15,23,42,0.06)] rounded-xl` primary, `bg-white/50 hover:bg-white/80 text-[#141416] rounded-xl` secondary) — zero borders.

### Counts, Labels & Status Indicators
- **Do NOT** put pill badges (`rounded-full bg-...`) above headlines (`Offline PDF Studio`), next to section titles (`Quick Tools [7]`), or on cards (`[PDF]`, `[Open]`).
- **Preferred**: Bare quiet typography (`<span className="text-[11px] text-slate-400">7</span>` right beside the heading, just like `HubFilesToolbar`), or subtle borderless label text (`PDF`) with a monochrome icon when needed.

### Cards & Thumbnails
- Cards use `rounded-2xl`, `bg-surface-container-lowest`, whisper-thin `border-slate-900/[0.055]` (or **no border** on matte pastel cards), and gentle resting shadow (`shadow-[0_1px_3px_rgba(15,23,42,0.04)]`) with soft hover lift (`hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)]`).
- Recent/saved files must display **real live previews** (e.g. `loadFilePreview` / `PdfPageThumb` Page 1 sheet thumbnail) rather than generic word placeholders.
