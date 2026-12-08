# AGENTS.md — Workspace Guidelines & Rules

## Communication Style
- **Plain, Simple Language**: The user is not a coder — always explain changes, status, options, and next steps in clear, everyday language without unnecessary technical jargon.

## UI & Styling Preferences
- **Design System Spec (Mandatory)**: Read `docs/DESIGN_SYSTEM.md` alongside `docs/DESIGN_TASTE.md` before designing or changing any UI screen.
- **No Colored Chrome, Borders on Buttons, or Clutter Pills**:
  - Keep navigation icons, action buttons, headers, and counts clean neutral monochrome (`#141416` ink, `#64748b` slate, `#ffffff` elevated surfaces on `#f6f8fb` ground).
  - Never add colored outlines/borders to buttons, never add decorative `rounded-full` status pills above headings or next to section headers, and never color sidebar/tool icons in bright accent hues.
  - Use each studio's soft matte pastel palette (`#fdf0f3`–`#eebcc9` for PDF, `#edf4fd`–`#bfd4f5` for Docs, etc.) **only** for soft matte showcase stages and thumbnail backgrounds.
- **Living Design Taste Board**: Refer to `docs/DESIGN_TASTE.md` for the user's cumulative UI inspiration gallery and aesthetic principles (update it whenever the user shares new design references without overwriting older ones).

## Architecture & Code Discipline
- Refer to `AGENT_RULES.md` for all core architectural rules:
  - Strict multi-window Tauri v2 desktop architecture (non-SPA).
  - Modular file discipline: strictly < 250–300 lines of code per file.
  - Non-blocking UI thread (heavy file I/O and native work in `src-tauri/` Rust backend).
  - Strict typing across all TypeScript/Rust IPC contracts and components.
  - Maintain and update `PROGRESS.md` concisely with every major adjustment.

## Engine-Under-the-Hood Strategy (Permanent Rule for All Studios)
- **Keep Solstice's clean UI and safe working copies on top; plug proven native engines underneath.**
- Never try to hand-write or "vibecode" complex heavy file surgery (PDF encryption/compression/OCR/redaction, video/audio transcoding, Office conversions, etc.) in fragile JavaScript when a battle-tested open-source native engine exists.
- Whenever upgrading an existing tool or building a heavyweight capability across **any** Solstice app (PDF, Docs, Sheets, Photo, Whiteboard, Audio, Video), upgrade the engine room inside `src-tauri/` (via Rust crates or Tauri sidecars) while keeping existing UI flows, design system, and `~/Documents/Solstice/` working-copy safety intact.
- Prefer permissive/cleanly distributable engines (e.g. QPDF, PDFium, Tesseract, FFmpeg) over heavy server runtimes or restrictive licenses.

## Solstice File Safety & Working-Copy Workflow (Strict & Permanent Rule)
- **External user files (PDFs, Docs, Whiteboards) must NEVER be mutated or edited in-place.**
- Isolated working copies in `~/Documents/Solstice/` (`PDFs/`, `Documents/`, `Whiteboards/`) are edited and saved instead, preserving originals untouched.
- Exporting changes to external locations happens via the **Export** / **Save As** flow.
- Do NOT create duplicate working copies (`-1`, `-2`) when re-opening an already-mapped external file, and only track the isolated working copy in Recents.
