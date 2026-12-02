# Solstice — Project Status & Roadmap

> **What Solstice Is**: An offline, local-first productivity and creativity suite built with **Tauri v2**, **Rust**, **React**, and **Tailwind CSS**, designed with soft, calm pale colors and safe local file handling.
> Older historical logs from the early prototype phases are archived in [`docs/CHANGELOG_ARCHIVE.md`](docs/CHANGELOG_ARCHIVE.md).

---

## Working Now

- **Hub**: Central multi-window launcher, recent files discovery across `~/Documents/Solstice/`, light/dark/system themes, Hub storage readout & folder shortcut, and in-app GitHub release updates checker.
- **Docs**: Rich document editor with Word (`.docx`), Markdown (`.md`), HTML, and `.txt` support, Find & Replace, zoom (`50%`–`200%`), keyboard shortcuts, outline navigation, and background auto-save to `~/Documents/Solstice/Documents/`.
- **PDF Studio**: Native PDF reader plus 9 offline tools (Merge, Split, Organize, Watermark, Page Numbers, Protect/Encrypt, Unlock/Decrypt, Images to PDF, PDF to Images) using isolated working copies in `~/Documents/Solstice/PDFs/`.
- **Whiteboard**: Drawing & diagram canvas (`.excalidraw`, `.tldr`, `.solstice`, JSON snapshots) with SVG/PNG export and auto-save in `~/Documents/Solstice/Whiteboards/`.
- **Photo Studio**: Multi-layer photo & design studio (`.png`, `.jpg`, `.webp`, `.svg`, `.solphoto`) with full-height `Assets | Layers` & `Navigator | Adjust | Layout` panels, draggable Tone Curve, Crop, Brush/Eraser, Text with Solstice Fonts, Shapes, Eyedropper, Rounded Frame, Undo/Redo, and auto-save in `~/Documents/Solstice/Photos/`.
- **Fonts Studio**: Google Fonts downloader and local font importer (`.ttf`, `.otf`, `.woff`, `.woff2`) stored in `~/Documents/Solstice/Fonts/` and synced live across windows.

---

## Recent Hardening & Cleanup (Nov 2026)

- [x] Security & data-safety fixes (tightened Tauri permissions/CSP, Markdown XSS sanitization, IPC path-traversal checks, safe window-close auto-save flush).
- [x] Bug-fix pass across PDF Decrypt/Tools/Recents, Docs Save/Export/Find/Zoom/Shortcuts/Status, Whiteboard listeners/snapshots, Font downloads/cleanup, and Hub UI/Updates.
- [x] Removed legacy Electron runtime (`src/main/`, `src/preload/`) and stubbed egui launcher/theme crates (`apps/`, `crates/`).
- [x] Unified app version sync across `package.json`, `Cargo.toml`, and Hub Updates, added Hub Settings folder/storage utility, and added automated unit tests (`npm test`).
- [x] Redesigned the Hub shell & Home screen with a rounded inset workspace, clean floating sidebar navigation, centered Home search across apps and recent files, and a collapsible Upcoming apps section.
- [x] Redesigned Files & Workspaces, Library (formerly Fonts, with open specimen rows and underline tabs), Updates (status card + hairline release history + clean `RELEASE_NOTES.md` workflow), Settings (full tab with theme previews and workspace storage), and trimmed redundant Categories view in Hub alongside Tauri v2 1-click in-app auto-updating.
- [x] Redesigned Solstice Docs (Docs Home, starter templates, full in-editor toolbar/menus/modals with Light & Dark mode support, plus delete modal & link/image/title fixes).
- [x] Redesigned Solstice PDF (PDF Home inset workspace shell, reader header/toolbar/sidebars/popovers/organize desk, and all 7 standalone PDF tool panels/cards/results with Light & Dark mode support and pale rose accents), removed 2 unused sidebar files, and fixed Organize thumbnail drag-and-drop, title rename disk sync, repeat page jumps, rotation persistence/annotations, print rendering, mouse-up capture, Esc/Arrow shortcuts, Eraser tool, canvas search highlighting, locked-PDF password prompt, starred-PDF pinning, and offline CMaps.
- [x] Redesigned Solstice Whiteboard (rounded dot-grid inset desk with quiet top-bar **Boards / Templates** underline tabs, clean hero + recent boards + 4 visual starter templates, dark-aware desk cards & vector illustrations, widened delete modal, synced Excalidraw & top bar/menus/library CSS with Light & Dark modes, and fixed Home board loading payload propagation, PNG async export promise awaiting, cold-load error banner wiring, and Export dropdown Esc dismissal).
- [x] Overhauled global Dark Theme (`html.dark` tokens, `.glass-*`, Docs/Whiteboard dark rules, and elevated dark card/input layers across Hub, Docs, PDF, and Whiteboard so surfaces separate cleanly instead of blending flat).
- [x] Combined the blended left sidebar + clean inset workspace shell with the upgraded 2-tier Hub app cards, wider Search bar (`/`), unified Recent Files panel, and clean monochrome filetype pills.
- [x] Redesigned Hub Files & Workspaces (`HubFilesView`, `HubFilesToolbar`, `HubFileCard`) with matching pure-white elevated cards, sculpted icon wells, monochrome type pills, file-size readouts, real `Newest / Name / Largest` sorting, `Open Folder` header action, always-accessible `...` card menu, and studio launch CTAs for empty category tabs.
- [x] Fixed multi-window close/file-open isolation (`emit_to` + window-label checks so closing one tool window no longer closes other open Solstice apps).
- [x] Rebuilt **Solstice Photo** from the ground up: gallery-first Light/Dark Home with soft plum/lavender-rose accents, inline **New Canvas** popover & `.solphoto` working copies in `~/Documents/Solstice/Photos/`, plus Image #2-faithful 3-column Studio with full-height `Assets | Layers`, slim top center strip, bottom floating dock pill, top-right live Navigator with `Fit` badge, draggable Tone Curve, `Auto | B&W | Film`, Blur & Rounded Frame, and `PNG / JPG / WebP / .solphoto` export.

---

## Up Next

1. **Future Suite Apps ("Coming Soon")**:
   - **Solstice Sheets**: Offline spreadsheet & formula engine.
   - **Solstice Slides**: Presentation designer.
   - **Audio / Video & Automations**: Offline media tools and local workflow recipes.

---

## Commands

- `npm test` — Runs TypeScript typecheck, automated unit tests, and Rust `cargo test --workspace`.
- `npm run build` — Builds the frontend production bundle (`dist/renderer/`).
- `npm run tauri:dev` — Starts the live multi-window desktop app in development mode.
- `npm run tauri:build` — Packages standalone desktop installers.

---

## Publishing a New App Update (Reminder)

- **Daily saves (`git commit` + push to `main`)** only save code safely on GitHub — users are **not** notified yet.
- **Shipping an update to users** happens only when we:
  1. Bump the version (e.g. `0.1.0` -> `0.1.1` for fixes, `0.2.0` for new apps) in `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`.
  2. Commit and push a matching Git tag (like `git tag v0.1.1 && git push origin v0.1.1`).
  3. GitHub automatically builds Windows/Mac/Linux installers and publishes the release — new visitors download the latest version, and existing users get the green dot in **Updates**.
