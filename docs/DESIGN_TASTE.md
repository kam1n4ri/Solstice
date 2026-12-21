# Solstice — Living Design Taste Board

> **Purpose**: A cumulative gallery of UI references the user shares over time. New references are appended without overwriting earlier entries.
> **Core Rule**: Follow `docs/DESIGN_SYSTEM.md` for Light-Mode studios (Hub, Docs, PDF, Whiteboard, Toolbox). **Solstice Photo** uses the crisp neutral Dark Studio theme documented below (which will also serve as the future Dark Mode blueprint for the rest of Solstice).

---

## Collected Reference Log

### Ref #1–#3 — Solstice Photo Dark Studio North Star (Dec 2026)
- **Sources**: User-shared macOS native open-source photo editor screenshots (Ref #1 primary dark theme & layout, Ref #2 clean layers & top zoom controls) + Affinity Photo/Designer studio screenshot (Ref #3 color wheel, precision panels, fluid mograph feel).
- **Color & Surface Hierarchy (Crisp Neutral Dark Charcoal — NOT muddy blue-gray or washed out)**:
  - Canvas pasteboard: deep matte charcoal (`#1b1b1e`)
  - Outer rails, tab bar, status bar: `#232326`
  - Docked inspector & tool options bar: `#27272a` with razor-thin `#141416` outer seams and `rgba(255,255,255,0.07)` inner hairlines
  - Recessed inputs: `#1c1c1f` with crisp 1px border
  - Precision Accent: **Muted Studio Plum / Lavender** (`#8f74c9` controls/handles/sliders, `#624e94` active layer row, `#baa4eb` soft tint text — matching Solstice Photo's Hub card identity, replacing default blue) used **exclusively** for active layer selection, transform bounding boxes/handles, sliders, and active checkboxes
- **Layout & Craft Principles**:
  - Multi-tab top bar (`Name @ 84% (RGB/8)`), contextual tool options bar underneath, slim single-column monochrome left tool rail with FG/BG color swatches at bottom, pixel rulers around the viewport, two-section right inspector (`Properties | Adjustments | Color` + History drawer above a dedicated `Layers` panel), and a slim bottom status bar with zoom, pixel size, and quiet shortcut hints.
  - **Zero "AI Slop"**: Strictly NO sparkle/star icons, NO emojis, NO gimmicky patterns, NO cheap bordered buttons or oversized puffy cards.
  - **Native Matte Discipline (Locked In)**: Zero faint white outlines on buttons or inputs — separate surfaces purely by clean matte graphite luminance steps (`#141416` outer gutter, `#1b1b1e` inset rounded canvas, `#242427` chrome, `#27272b` rounded `14px` inspector/layers cards, `#1c1c1f` borderless recessed inputs, `#323237` matte pill controls); use weighted solid + stroke native-style tool icons (not thin hollow wireframes), pill tab switchers, inset rounded layer rows, and custom dark dropdowns/checkboxes/blue-filled sliders.
  - **Fluidity**: Crisp Affinity-style micro-motion, instant GPU-driven slider/canvas response, scrubbable numeric inputs, and 100% lossless full-resolution preview (never blurry upscaled thumbnails).
