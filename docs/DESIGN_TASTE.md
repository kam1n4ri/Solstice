# Solstice — Living Design Taste Board

> **Purpose**: A permanent, cumulative record of UI designs the user likes so future updates reflect their evolving visual taste as a whole — never forgetting earlier references when new ones arrive.
> **Rule**: Sharing an inspiration image does **not** mean "copy this whole layout onto the current screen." Extract what makes it feel clean, calm, and usable, and blend it naturally with `AGENTS.md` (pale, soft colors + light/dark mode support + everyday usability).

---

## Core Visual Principles Across All References

1. **Frame & Soft Canvas Hierarchy**: Gently tinted outer background framing a crisp, rounded inner workspace card (`rounded-2xl`, whisper-thin 1px border, tiny shadow).
2. **Typography & Negative Space Over Boxes**: Avoid stacking bordered boxes inside bordered boxes. Let generous whitespace, scale contrast, opacity, and subtle hairline dividers create structure.
   - **Borderless Pills, Badges & Hover States**: Never wrap small status badges, version pills, category tags, hover highlights, or active checkmarks in outer border lines (`border` / `ring`). Use clean borderless soft fills (`bg-slate-900/[0.045]` / `bg-blue-500/[0.08]`) or subtle shadow lift instead.
3. **Quiet Navigation**: Floating minimal sidebar items, subtle muted inactive tabs vs crisp active labels with delicate underline/pill accents — zero bulky toolbars.
4. **One Clear Focal Point**: Each screen should feel calm on first glance, tucking secondary/upcoming items away neatly instead of showing every control at once.
5. **No AI Fluff or Clutter**: Avoid generic marketing taglines, sparkle icons, redundant icons next to wordmarks, or raw technical file paths on cards.

---

## Collected Reference Log (Cumulative)

  - **Home**: Top-aligned `Home` header + compact `/` search bar on the shared `#f6f8fb` / `#11141d` canvas, grand 3D matte-grain [`SpinRingStats`](../src/renderer/components/ui/spin-ring-stats.tsx) studio carousel (Docs, PDF, Whiteboard, Photo in pale Light & muted Dark tones with continuous living animations when open, quiet indicator dots, and side sliding arrow controls), live-preview Recent Files (`HubFilePreviewStage`), and borderless soft pills throughout.

### Ref #2 — Soft Framed Split Workspace (Messenger-style inset shell)
- **What resonated**: Soft off-white outer frame wrapping a crisp white rounded workspace, minimal floating icon pills on the left edge, ultra-clean list rows with clear alignment and zero heavy borders.
- **Applied in**: Hub shell & inset rounded canvas, Recent Files clean rows.

### Ref #3 — Quiet Dark Creative Studio (Minimal canvas + floating tools)
- **What resonated**: Whisper-quiet dark surfaces, razor-thin 1px borders (`opacity`), compact floating toolbar pills and small popovers, letting the work area take almost the entire screen.
- **Useful for**: Future **Whiteboard**, **PDF**, **Photo**, and Dark Mode polish across apps.

### Ref #4 — Pastel-Tinted Soft Media Shell (Lavender-framed workspace)
- **What resonated**: Soft pastel-tinted outer frame contrasting with a bright rounded center card, light muted headers, soft translucent pills and album/item rows.
- **Useful for**: Overall Hub warmth, **Media / Audio / Library** surfaces.

### Ref #5 — Warm Editorial Storybook Card (Autumn illustrated split)
- **What resonated**: Strong editorial headline paired with a small quiet paragraph and one clean pill button surrounded by generous empty space; warm, organic, unhurried mood.
- **Useful for**: Empty states, onboarding/welcome moments, editorial headers without clutter.

### Ref #6 — Frosted Minimal Modal & Tab Contrast (Dark liquid-glass sign-in)
- **What resonated**: Large confident active vs softly faded inactive headings (`Sign In` / `Join`) with just one tiny warm accent bar underneath as the indicator, clean minimal inputs, frosted glass panel feel (`backdrop-blur`), zero clutter.
- **Useful for**: Modals (**Settings**, **Delete/Export**), large view switches (e.g. **Library** `Discover` / `Installed` tabs), and dark-mode surfaces.

### Ref #7 — `PHOTO.WORKSHOP` & Studio Timeline References
- **What resonated**: High-craft dark photo editor side menus, buttons, and Tone Curve graphs (`PHOTO.WORKSHOP`), plus multi-track dark timelines (`Torenno` / cut-shot timeline) for future Video/Audio tools.
- **Note**: Side menus and buttons need genuine visual craft and polish — do not rush or copy Whiteboard layouts onto Photo.

### Ref #8 — `3D Studio` & `Node Canvas` References
- **What resonated**: Cool dark architectural/blueprint workspace feel (`3D Studio` and Unreal Blueprint-like `Node Canvas`), atmospheric depth, crisp floating inspector surfaces.

### Ref #9 — Explicitly Disliked: Stark Black-and-White Dashboard (`Coders`)
- **What did NOT work**: Plain black-and-white / flat gray monochrome styles feel sterile and uninspiring; avoid using Image #4 (`Coders`) as inspiration. Always align closely on layout and visual direction with the user before building **Solstice Photo** again from the ground up.

### Ref #10 — Hub Refinements (Files & Workspaces, Library, Updates, Micro-Interactions)
- **What resonated**:
  - **Consistent Elevated Controls**: Elevated white `rounded-xl` buttons with whisper-thin border & soft shadow (no dark hover pop-up borders, no harsh saturated blue/green pills or outlines).
  - **Files & Workspaces**: Interactive pastel `GlassFolder` workspace cards that preview + filter on click, day-grouped (`Today / Yesterday / Earlier`) bento live preview cards, unclipped frosted menus, and Kokonut UI-inspired pale **`HoldButton`** press-and-hold confirmation (`Hold to Delete`) for safe file deletion.
  - **Library (Fonts)**: Clean `#f6f8fb` ground, unified `Search | Preview` bar, gliding borderless category tabs, wide single-column rows with recessed preview stage, inline weight toggles (`Light`–`Bold`), click-to-type text, bounded scrolling with auto-loading at bottom, and floating bottom-right **`HubToast`** notifications instead of layout-shifting banners.
  - **Updates**: Cohesive Hub header (`Updates` + elevated `Check now` / `Update` buttons) paired with a calm single-row version status strip and a box-free vertical timeline (`version` + `date` sticky rail, continuous hairline, expandable pale `New / Updates / Bug Fixes` accordions) matching **Files & Workspaces** and **Library**.
  - **Settings**: Open two-column hairline-divided sections on the shared `#f6f8fb` / `#1c1e24` Hub canvas: elevated `Light / Dark / System` cards, motion-powered **Workspace Storage** [`UsageMeter`](../src/renderer/components/ui/usage-meter.tsx) card (Ref #2, with rolling odometer digits, blur-slide captions, and spring-animated monochrome-slate bar) across Documents/PDFs/Whiteboards/Photos/Fonts with `Documents / Solstice` copy/open actions, and a clean **About Solstice** row.
  - **Transitions**: Gliding active sidebar pill highlight + centered isometric dot-matrix cube loader (`AbstractCubeIsometricLoader`) covering tab swaps cleanly until ready.

### Ref #11 — Hub 3D SpinRing Home & Soft Graphite Dark Mode
- **What resonated**:
  - **Clean Minimal Studio Ring**: Only the 4 active studios (**Docs**, **PDF**, **Whiteboard**, **Photo**), clean titles without numbering prefixes (`Studio 01`), borderless matte-grain cards, side navigation arrows, quiet dot indicators, and subtle continuous living animations on open studios instead of bright green `"Open"` pills.
  - **Soft Graphite Dark Theme**: Warm neutral graphite progression (`#16171c` sidebar/shell -> `#1c1e24` inset workspace -> `#242730` cards -> `#2b2f3a` hover lift) paired with smoky pastel-graphite gradient cards (no muddy maroons or pitch-black gradients), gentle diagonal highlight sheen (`0.055` white), frosted graphite `GlassFolder` tabs, and softly toned document/PDF previews (`brightness-[0.92]`) so Dark Mode matches the calm airiness of Light Mode.
- **Note for Next Session**: Image #4 from the Updates references (compact floating `"Version X is now available!"` toast with `Install` / `Later` buttons) and the **Settings** tab polish are queued if the user asks next, plus a future revisited Library sub-sidebar (with clean attached concave-corner geometry) when Library expands beyond Fonts.

### Ref #12 — Clean Monochrome Chrome & Strict No-Pill / No-Bordered-Button Rule (PDF Home Critique)
- **What did NOT work**: Painting PDF's chrome with bright pink icons (`Home`, 7 pink square icon boxes), colored bordered pill buttons (`Open PDF`), and count/status pill badges (`Offline PDF Studio`, `Quick Tools [7]`, `[PDF]`).
- **Evolved rule (codified in `docs/DESIGN_SYSTEM.md`)**:
  - All app chrome (sidebar icons, section headers, counts, buttons, tool tiles) stays calm monochrome slate/ink on white/`#f6f8fb` surfaces — zero colored button borders, zero pill clutter, zero colored square icon wrappers.
  - PDF's signature soft dusty-blush matte palette (`#fdf0f3` -> `#fae0e7` -> `#f5ced9` -> `#eebcc9`) is reserved strictly for soft matte hero stages and thumbnail backdrops, matching Hub's PDF card in `SpinRingStats` and `GlassFolder`.

### Ref #13 — Minimal Monochrome Bento Directory (Tools Reference)
- **What resonated**: Calm, well-proportioned asymmetric bento cards (tall outer cards + stacked middle cards + balanced bottom rows) where each card showcases one bold, minimal monochrome visual mark (large typography `Aa`, clean abstract layout blocks, 3 stepped lock tiles, concentric ring icon) above a crisp icon + title + short muted description — zero clutter, zero colored icon boxes.
- **Applied in**: **Solstice PDF Tools** (`PdfAllToolsView`, `PdfToolIllustration`) in Light Mode, with a dynamic grid span helper and gliding category tabs so adding more tools later always fills rows cleanly without orphan gaps.

### Ref #14 — Solstice Photo 2.0 Direction (Picsart Presets + Pixlr Toolset + Playground Duperré Calm Layout + Layered Anime Poster Goal)
- **What resonated**:
  - **Calm Grouped Workspace (Playground Duperré)**: Instead of cramped 28-icon vertical Photoshop/Pixlr toolbars (explicitly disliked for visual clutter) or overly playful/gimmicky skeuomorphic dials (explicitly disliked as too expressive), group tools cleanly on a minimal left rail, keep **Layers** (with groups & clipping masks) accessible, and show a clean context-aware right inspector (`Layout`, `Text`, `Fill/Stroke`, `Effects`) that only displays controls for the active selection.
  - **Rich Non-AI Toolset (Pixlr E / Picsart)**: Full everyday pixel & design capability first (zero AI clutter): canvas presets (Story, Thumbnail, Poster, Custom), Move/Select/Crop/Resize, Shapes/Pills/Cards/Shadows/Clipping Masks, Text with Solstice Fonts, Brushes/Pen/Eraser/Fill/Gradient/Color Replace/Eyedropper, and Retouch (Heal, Clone, Blur, Disperse, Dodge & Burn) — built on a fast, lag-free engine with binary `.solphoto` storage.
  - **Theme & Canvas Accuracy**: Follow Solstice's global Light + Soft Graphite Dark Mode across all UI chrome, with a quick neutral light/grey/dark canvas-backdrop toggle so photo colors stay accurate.

### Ref #15 — Saved Character Prompt: Sentient WebGL Particle Being (Paused — Remember for Future Return)
- **Status**: Solstice AI has been removed for now until its purpose is redesigned, **but keep this character prompt permanently** so we can bring the character back cleanly whenever needed.
- **Character Concept & Prompt Summary**:
  - A living, sentient **WebGL stipple-particle bust silhouette** (head, neck, shoulders, subtle eyes) made of tens of thousands of fine white light grains outlined by soft rim lighting against deep matte obsidian (`#070709`).
  - **Presence & Scale**: Large, commanding, and genuinely alive — rising boldly above/around the prompt area when idle, and remaining large and clearly visible behind frosted translucent message cards during active conversations so it never feels like a tiny dim ghost.
  - **Autonomous Life**: Tracks the cursor globally across the window (even behind foreground UI), gently wanders its gaze with soft breathing and occasional shimmer ripples when resting, ripples on every keystroke, and drifts softly into `Asleep` when idle (waking with a ripple on return).
  - **Prompt-Box Hugging (`THE HUG`)**: Particles organically pour around and hug the rounded top/sides of the floating input container with subtle perimeter flow while working.
  - **12 Expressive Moods (Automatic — never a manual mood switcher in the final UI)**:
    - `Idle` (at rest, cursor-tracking, particles part near pointer)
    - `Listening` (head dips forward, face brightens, leans in while typing)
    - `Thinking` (looks up/away, bands of light circle the head, waves climb the body)
    - `Voice` (sound rings spread from both ears pulsing with live loudness)
    - `Research` (slowly turning latitude/longitude grid)
    - `Review` (scanning beam sweeps down the front leaving lines of light)
    - `Analyse` (vertical columns rise and fall through the chest)
    - `Reading` (two eyes open, blink, and flick across lines of text)
    - `Speaking` (waveform mouth line opens and moves while replying)
    - `Streaming` (particles stream off both sides of the head and fade out)
    - `Error` (horizontal slices slip sideways and flare)
    - `Asleep` (head dropped, dimmed, slow calm breathing)
  - **Related Queued Idea — Glyph Voice Input**: Dark floating voice pill where spoken words materialize as glowing ASCII/pixel glyphs rising out of a shimmering ASCII waveform mound with live timer & stop button.
