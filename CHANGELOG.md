# Changelog

All notable changes to **QACaptureTool** are documented in this file.

## [Unreleased]

### Changed
- **License Migration to GNU GPL v3.0 (`GPL-3.0-or-later`)**:
  - Added canonical [LICENSE](LICENSE) (GNU GPL v3.0) and [NOTICE](NOTICE) preserving attribution to **Thiago Carvalho de Mello**.
  - Added `SPDX-License-Identifier: GPL-3.0-or-later` and copyright headers across all tracked `.js` and `.cs` source files under `src/`.
  - Updated `package.json`, UI About metadata, `README.md`, and `docs/ARCHITECTURE.md` to reflect `GPL-3.0-or-later`.

## [1.1.0] - 2026-12-04

### Added
- **Multi-Monitor Cursor & Click Overlays (`src/main/windows/cursorOverlay.js`)**:
  - Dedicated transparent click-through overlay window per connected display (`screen.getAllDisplays()`), eliminating mixed-DPI clipping and coordinate offsets across monitors.
  - Dynamic display hot-plug synchronization (`display-added`, `display-removed`, `display-metrics-changed`) and clean cursor leave handling (`cursor.html`).
  - Pointer locator (`Ctrl+Shift+L` / double-CTRL) targets the active monitor under the cursor.
- **Window Mode & RDS Mouse Effects Compositing (`src/renderer/js/cursorEffectsRenderer.js`, `src/main/native/MouseHook.cs`, `src/renderer/js/recorder.js`)**:
  - Per-Monitor DPI Aware v2 (`SetProcessDpiAwarenessContext`) + `DwmGetWindowAttribute`/`GetWindowRect` tracking for `window:<HWND>:0` sources (including Remote Desktop / `mstsc.exe`).
  - WebCodecs `MediaStreamTrackProcessor` / `MediaStreamTrackGenerator` pipeline renders cursor highlight, click ripples, button indicators, and pointer locator directly into recorded frames and live target preview whenever a `window:...` source is captured.
- **Multi-Monitor Drawing & Shapes During Recording (`src/main/windows/drawingOverlay.js`, `src/renderer/overlays/drawing.html`)**:
  - Annotation canvas now opens across **all available monitors** and remains enabled **during active recordings**, so live annotations and numbered bug steps are captured directly into the recording.
  - Single-line floating draggable toolbar (`flex-wrap: nowrap`) with a new **Shapes & Colors** dropdown menu featuring **Rectangle**, **Circle**, **Triangle**, **Arrow**, preset color swatches, and a custom color picker, synchronized across all displays.
- **Offline Brazilian QA Test Data Generators (`src/renderer/js/testDataGenerator.js`)**:
  - Dedicated sidebar menus for **Person Generator** (`Gerador de Pessoas`) and **Company Generator** (`Gerador de Empresas`) inspired by 4Devs.
  - Generates mathematically valid CPFs (matching UF fiscal region), CNPJs, RGs, State Registrations (IE), DDD-matched phones, and **ViaCEP-verified real Correios CEPs** paired with official `logradouro`, `bairro`, and `cidade` for all 27 Brazilian UFs.
  - Includes one-click **Copy** button per field, plus **Copy JSON** and **Copy Text**, and automatic regeneration when changing UF or formatting.
- **Modern Color Themes & Typography System (`src/renderer/css/main.css`, `src/renderer/css/components.css`, `src/renderer/js/app.js`)**:
  - **8 curated themes** (Light default): *Classic Light*, *Warm Paper*, *Arctic Mint*, *Dark Cyber*, *Midnight Indigo*, *Nord Frost*, *Dracula Neon*, and *Emerald Studio*.
  - **5 modern font presets**: *Modern Sans (Inter / Segoe UI)*, *Geometric Studio (Plus Jakarta Sans)*, *Tech Display (Space Grotesk)*, *Developer Mono (JetBrains Mono)*, and *Clean Editorial (DM Sans)* with live preview and native Windows fallbacks.
  - Visual theme swatch cards in General Preferences and quick 1-click header theme toggle (`☀️`/`🌙`).
- **Google Drive Cloud Upload & Sharing (`src/main/services/googleDriveService.js`, `src/main/index.js`)**:
  - Direct browser OAuth 2.0 flow with PKCE (`S256`) and local loopback callback (`127.0.0.1`), plus OAuth Playground access-token support and Demo mode.
  - Drive-scope validation via `/drive/v3/about` (fixing HTTP 401 on `drive.file`-only tokens), automatic `refresh_token` renewal, Windows `rundll32.exe` browser launch fallback, and global `.hidden` modal state handling.

### Fixed
- **Target Rectangle Minimize / Restore (`src/main/windows/selectionOverlay.js`, `src/main/index.js`)**:
  - Restores minimized selection overlays when re-selecting Target Rectangle mode, starting recording, or restoring from the taskbar, preserving normal bounds instead of `-32000`.
- **Share Modal Visibility (`src/renderer/css/main.css`)**:
  - Added global `.hidden { display: none !important; }` rule so uploading, success, and error states in the Google Drive share modal never overlap.

---

## [1.0.0] - 2026-11-12

### Added
- Initial release of **QACaptureTool — Defect & Screen Studio** for Windows (`x64` & `ia32`).
- Multi-mode screen recording (Full Desktop, Hollow Target Rectangle with presets, Application Window, Game & 3D 60 FPS, Audio Only).
- Floating always-on-top Mini Controller, WebVTT/SRT voiceover captions, automated Markdown & JSON defect reports with hardware/OS telemetry, and multilingual UI (`en`, `pt-BR`, `es`).
