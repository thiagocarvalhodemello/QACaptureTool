# Changelog

All notable changes to **QACaptureTool** are documented in this file.

## [1.7.1] - 2026-12-09

### Changed
- **Clean Fresh-Install Defaults (`src/main/config.js`, `src/main/services/securityPolicyService.js`, `src/renderer/index.html`, `src/renderer/js/app.js`, `src/main/windows/cursorOverlay.js`, `src/renderer/js/recorder.js`)**:
  - Set fresh-install defaults across all new builds to **English (`en`)**, **Classic Light (`light`)**, and **Modern Sans (`modern-sans`)**.
  - Disabled all **Automated Defect Documentation** checkboxes (`autoGenerateBugReport`, `includeSystemSpecs`, `includeTelemetry`, `includeMachineIdentity`, `generateCaptions`, `hideDuringRecording`), **Google Drive Storage** (`connected: false`, `sharePublicByDefault: false`), and all **Video & Audio / Mouse Effects** options (`showCursor`, `clickEffect`, `pointerLocator`, `cursorHighlight`, `highlightClicks`, `highlightKeypresses`, `includeMicrophone`, `includeSystemAudio`) by default, aligning UI markup and JS boolean fallbacks.
- **UI Scrollbar Polish (`src/renderer/css/main.css`)**:
  - Hid all vertical scrollbars across the workspace (`::-webkit-scrollbar:vertical`) while keeping vertical scrolling fully functional and preserving themed horizontal scrollbars where horizontal overflow is needed.
- **CI Packaging Fix (`package.json`, `scripts/build_corporate.js`)**:
  - Added `--publish never` to `electron-builder` packaging scripts so GitHub Actions tag workflows do not attempt implicit unauthenticated publishing before the release upload step.

## [1.7.0] - 2026-12-08

### Added
- **Dual Edition Architecture — Standard & Corporate SI (`src/main/services/securityPolicyService.js`, `src/main/edition.json`, `electron-builder.corporate.json`, `scripts/build_corporate.js`, `docs/CORPORATE_SI.md`)**:
  - Introduced `QACaptureTool Corporate` (`npm run start:corp` / `npm run build:corp`) enforcing strict corporate Information Security controls (`QCT-01` through `QCT-11`):
    - **Google Drive & External Auto-Updater Disabled**: All Drive auth/upload paths and public GitHub update checks are blocked in main/renderer (`disabledByPolicy: true`).
    - **Offline Evidence ZIP Export (`src/main/services/zipExportService.js`)**: Replaces cloud Share in Corporate Library with 1-click `<baseName>-EvidencePackage.zip` packaging (pure-JS CRC-32 + Deflate archive containing recording + companion `.md`/`.json`/`.vtt`/`.srt`).
    - **Privacy-First Audio & Captions**: Microphone, system audio, and captions default to **OFF**, require confirmation prompts before enabling audio, and block Chromium cloud `SpeechRecognition`.
    - **Remote Desktop / Production Window Guard**: Displays `#rdsSecurityWarning` banner on Home tab when selecting `mstsc`/`RDS`/Production windows.
    - **Corporate Installer Target Only**: Builds only NSIS x64 setup (`dist/corporate/QACaptureTool-Corporate-Setup-1.7.0-x64.exe`, zero portable target).
- **Separate Distribution Directories (`package.json`, `electron-builder.corporate.json`, `scripts/generate_checksums.js`, `.github/workflows/release.yml`)**:
  - Separated packaged outputs cleanly into `dist/standard/` (Standard Edition) and `dist/corporate/` (Corporate SI Edition), with dedicated tag workflows (`v*` vs `v*-corporate`) and checksum manifests (`SHA256SUMS.txt` vs `SHA256SUMS-Corporate.txt`).

### Security Hardening (Applied to Both Editions)
- **QCT-01 / QCT-02 (`googleDriveService.js`, `secretStoreService.js`, `storageService.js`, `index.html`, `app.js`)**:
  - Drive uploads now remain **private by default** (`makePublic = false`); public `type: 'anyone'` links are created only when explicitly enabled via `#chkGdrivePublicLink`.
  - Encrypted `googleDrive` `accessToken`, `refreshToken`, and `clientSecret` at rest using **Windows DPAPI (`electron.safeStorage`)**.
- **QCT-05 (`systemInfoService.js`, `defectReportService.js`, `config.js`)**:
  - Omitted `hostname` and Windows `username` by default (`includeMachineIdentity: false`) from `-Report.md` and `-Report.json` (and blocked unconditionally in Corporate edition).
- **QCT-06 (`src/main/index.js`, `src/preload/index.js`)**:
  - Restricted Electron `setPermissionRequestHandler` and `setPermissionCheckHandler` to an explicit `file://` allowlist (`media`, `display-capture`, `audioCapture`, `clipboard-sanitized-write`).
  - Updated `setDisplayMediaRequestHandler` to honor the user-selected capture source (`capture:setActiveSource`) and attach `audio: 'loopback'` only when system audio is enabled.
- **QCT-07 (`src/renderer/js/captionGenerator.js`)**:
  - Removed synthetic form-text narration fallback (`getContextualNarration`) so defect titles/steps are never fabricated as spoken transcripts.
- **QCT-09 & QCT-10 (`src/main/services/storageService.js`)**:
  - Enforced `resolveSafeOutputPath()` (`fs.realpathSync` + `path.relative` + extension allowlist) across delete, rename, open, show-in-folder, export-zip, and Drive upload handlers.
  - Removed `child_process.exec` command strings completely, using `shell.openPath()` and `shell.showItemInFolder()`.
- **QCT-11 (`src/renderer/index.html`, `src/renderer/overlays/*.html`)**:
  - Removed external Google Fonts stylesheet (`fonts.googleapis.com`) to eliminate external IP leakage and enforced strict `Content-Security-Policy` headers across the main window and all overlay windows.

## [1.6.0] - 2026-12-08

### Added
- **Integration & Test Tools Collapsible Menu (`Integração & Testes`)**:
  - **API Tester (`Testes de API`, `src/main/services/apiTesterService.js`, `src/renderer/js/integrationHelpers.js`, `src/renderer/js/integrationToolsUI.js`)**:
    - Main-process Node `http`/`https` client avoiding browser CORS blocks, with `gzip`/`deflate`/`br` decompression, redirect following (up to 5 hops), configurable timeout, and self-signed SSL bypass toggle.
    - Query Params, Headers, Auth (**Bearer Token**, **Basic Auth**, **API Key** in Header/Query), Body (**JSON** with formatter, **Form URL-Encoded**, **Text**, **XML**), response inspector (*Pretty*, *Raw*, *Headers* with status badge, duration in `ms`, and payload size), **Copy/Import cURL**, saved requests, and recent history (`Ctrl+Enter` shortcut).
  - **Database Query (`Consulta de Banco`, `src/main/services/databaseService.js`)**:
    - Pure-JS drivers (`mssql`, `mysql2`, `pg`) supporting **SQL Server**, **MySQL/MariaDB**, and **PostgreSQL** via IP/Host, port (`1433`/`3306`/`5432` auto-defaults), database/schema, SQL Server instance, username, password, SSL/`TrustServerCertificate`, timeout, **Test Connection**, saved connection profiles, and query history (`Ctrl+Enter` shortcut).
    - **Safe Mode** analyzer (`analyzeSqlSafety`) ignoring comments and string literals while requiring explicit confirmation before running mutating/destructive commands (`DELETE`, `UPDATE`, `DROP`, `TRUNCATE`, `ALTER`, `INSERT`, etc.).
    - Multi-result-set tabs, row-limit selector (`10–10000`), live table filter, click-to-copy cell values, **Copy JSON**, and **Export CSV** (RFC 4180 + UTF-8 BOM for Excel).
- **Encrypted Credential Storage (`src/main/services/secretStoreService.js`)**:
  - Uses Windows DPAPI (`electron.safeStorage`) to encrypt saved database passwords and API auth tokens/credentials on disk while preserving clean runtime decryption in `storageService.js`.
- **Resizable Split Panes in Barcode & QR Code Generators (`src/renderer/index.html`, `src/renderer/css/components.css`, `src/renderer/js/app.js`)**:
  - Added `#bcSplitResizer` and `#qrSplitResizer` horizontal drag splitters via shared `bindHorizontalSplitResizer()` helper with persisted widths (`localStorage.bcSplitLeftPct` / `qrSplitLeftPct`) and double-click reset.

### Fixed
- **Auto-Updater Download Progress Visibility (`src/renderer/index.html`, `src/renderer/css/components.css`)**:
  - Pinned `#updateProgressContainer` and `#updateErrorMessage` outside `.modal-body` directly above `.modal-footer` so download progress remains visible at all times regardless of release-notes scroll position.
- **CI Test Asset & Self-Contained Fixtures (`.gitignore`, `scripts/test_mp4_duration.js`)**:
  - Reordered `!assets/**/*.png` below `*.png` in `.gitignore` so `assets/icons/icon.png` is tracked in Git for CI (`npm test` Test 4).
  - Added an inline synthetic ISO-BMFF `moov`/`mvhd`/`mdhd` buffer fallback in `scripts/test_mp4_duration.js` when a local sample `.mp4` recording is absent.

## [1.5.1] - 2026-12-08

### Fixed
- **Active Target Source Dropdown Horizontal Overflow (`src/renderer/css/components.css`, `src/renderer/css/main.css`, `src/renderer/js/app.js`)**:
  - Constrained `.source-selection-bar`, `.custom-select`, `.app-main`, `.tab-content-container`, and `.tab-page` with `min-width: 0`, `overflow: hidden` / `overflow-x: hidden`, and `text-overflow: ellipsis` so long window titles never push `#btnRefreshSources` off-screen or spawn a horizontal scrollbar.
  - Truncated `#selectSource` display labels at 85 characters while preserving the full source name and type in the native `title` tooltip.
- **CI Lockfile Synchronization (`package.json`, `package-lock.json`)**:
  - Synchronized `package.json` and `package-lock.json` versions (`1.5.1`), license (`GPL-3.0-or-later`), and `electron` / `electron-builder` ranges so `npm ci` runs cleanly in automated release workflows.

### Security & CI
- **Reproducible GitHub Actions Release Pipeline (`.github/workflows/release.yml`, `SECURITY.md`, `scripts/generate_checksums.js`)**:
  - Added automated tag-triggered Windows `x64` release workflow recompiling `MouseHook.cs` from source, running `npm test`, generating `SHA256SUMS.txt`, and publishing signed GitHub Build Provenance Attestations, paired with security and SmartScreen verification documentation across `SECURITY.md`, `README.md`, `docs/ARCHITECTURE.md`, and `docs/USER_GUIDE.md`.

## [1.5.0] - 2026-12-08

### Added
- **Test Mass Data Manager (`Massa de Teste`, `src/renderer/js/testMassManager.js`)**:
  - Dedicated top-level sidebar menu positioned directly above **Generators (`Geradores`)** with persistent storage in `qacapture_config.json` (`config.testMass`).
  - Pre-configured lists (**Clientes**, **Produtos**, **Usuários / Contas**, **Códigos / Cupons**) plus Electron-safe inline editor (`#tmInlineCatEditor`) to create, rename, and delete custom lists, and **drag-and-drop pill reordering** persisted automatically.
  - Enter or paste data (1 item per line) on the left or import `.txt`/`.csv`/`.tsv` files, with duplicate removal (`deduplicateText`) and optional **Split `Label | Value` (or Excel Tab)** parsing.
  - Live quick-copy preview on the right with individual 1-click **Copy** buttons (and click-to-copy values), automatic used/copied tracking (`✓`), sequential **Copy Next**, **Reset Used**, instant text search, and status filter pills (*All*, *Pending*, *Used*).
  - **Draggable vertical panel splitter** (`#tmSplitResizer`) between list input and preview with persisted width ratio (`localStorage.tmSplitLeftPct`) and double-click reset.
  - Complete translations in `en`, `pt-BR`, and `es`.

## [1.4.0] - 2026-12-08

### Added
- **Offline Barcode Generator (`src/renderer/js/barcodeGenerator.js`)**:
  - Generates standard barcodes (`EAN-13`, `ISBN-13`, `EAN-8`, `UPC-A`, `Code 128`, `Code 39`, `ITF-14`, `ITF`, `Codabar`, `MSI`) 100% offline with automatic check-digit calculation/validation and random valid sample generation.
  - Supports bar width & height sliders, `0°`/`90°`/`180°`/`270°` rotation, foreground/background colors, transparent backdrop, optional custom caption, clipboard PNG copy, and PNG/SVG download.
- **Offline QR Code Generator (`src/renderer/js/qrCodeGenerator.js`)**:
  - Pure-JS ISO/IEC 18004 encoder (Versions `1`–`40`, UTF-8 Byte mode, Reed-Solomon GF(256), ECC `L`/`M`/`Q`/`H`) with dedicated builders for **URL/Text**, **Wi-Fi**, **Pix (EMVCo BCB BR Code + CRC-16/CCITT-FALSE Copia e Cola)**, **Contact (vCard 3.0)**, **WhatsApp**, and **Email**.
  - Supports size, error-correction level, quiet-zone margin, colors, transparent background, caption, clipboard PNG copy, payload copy, and PNG/SVG download.
- **Unified Collapsible Sidebar Menu (`src/renderer/index.html`, `src/renderer/css/main.css`, `src/renderer/js/app.js`)**:
  - Grouped **Persons**, **Companies**, **Barcode**, and **QR Code** under a single expandable **Generators** (`Geradores`) sidebar menu with indented submenus, active parent indicator, and automatic expand-on-click when sidebar is retracted.

### Fixed
- **Auto-Updater Clean Shutdown, UAC Elevation & Auto-Relaunch (`src/main/index.js`, `src/main/services/updateService.js`, `src/renderer/css/components.css`)**:
  - Added missing `mouseHookService` import and `forceQuitForUpdate()` to destroy all hidden/overlay windows, release the single-instance lock, and exit immediately (`app.exit(0)`) without leaving background processes.
  - Replaced detached `powershell.exe` spawning with an independent console launcher (`launch-update.cmd` via `cmd.exe /d /s /c "start ..."`), automatic UAC elevation (`-Verb RunAs`) when installed in `Program Files`, `taskkill.exe` process-tree cleanup, unelevated desktop relaunch via `explorer.exe`, and scrollable `#modalAppUpdate` layout.

## [1.3.1] - 2026-12-07

### Changed
- **Cleaner Main Window UI (`src/main/index.js`, `src/main/windows/mainWindow.js`)**:
  - Removed the native Electron application menu bar (`File`, `Edit`, `View`, `Window`) via `Menu.setApplicationMenu(null)`, `autoHideMenuBar: true`, `setMenuBarVisibility(false)`, and `removeMenu()` so the workspace opens cleanly without an unneeded top menu bar (even when pressing `Alt`).

## [1.3.0] - 2026-12-07

### Added
- **Automatic GitHub Version Updater & Clean Reinstall Pipeline (`src/main/services/updateService.js`, `src/renderer/index.html`, `src/renderer/js/app.js`)**:
  - Automatically checks GitHub Releases (`thiagocarvalhodemello/QACaptureTool`) on every startup (configurable in **General → Application Updates**) and offers manual check buttons in **General** and **About** tabs.
  - Displays a header update badge and an interactive update modal (`#modalAppUpdate`) comparing current vs. latest versions, showing release notes, install mode (`Setup` vs. `Portable`), and real-time download progress with cancel support.
  - Executes a detached PowerShell clean-update pipeline (`apply-update.ps1`) that closes the app, cleanly uninstalls the previous NSIS version (or replaces the Portable binary), removes Electron runtime caches, stale shortcuts, registry remnants, and temporary installer leftovers (while never deleting user recordings and optionally preserving user settings), then installs and launches the new version automatically.
  - Full `en`, `pt-BR`, and `es` translations for all updater dialogs and statuses.
- **Library Rename & Action Icons (`src/main/services/storageService.js`, `src/renderer/index.html`, `src/renderer/js/app.js`)**:
  - Added interactive **Rename** modal (`#modalRenameFile`) and `renameRecording()` backend support that safely renames evidence files along with companion `-Report.md`, `-Report.json`, `-Captions.vtt`, and `-Captions.srt` files.
  - Added vector SVG icons to all Library row action buttons (**Open**, **Show**, **Rename**, **Share**, **Delete**) and toolbar actions (**Refresh**, **Open Folder**).

### Fixed
- **Windows `x64` Build Targets (`package.json`, `README.md`, `docs/ARCHITECTURE.md`)**:
  - Restricted `build.win.target` (`portable` and `nsis`) and build scripts to `x64`, eliminating Electron 45 `win32-ia32` HTTP 404 build errors.
- **External Link Opening (`src/main/index.js`)**:
  - Added missing `shell` import from `electron` so `openExternalUrlSafe()` opens release and documentation links natively via `shell.openExternal`.

## [1.2.0] - 2026-12-07

### Added
- **Rich Text & Markdown Editor for Steps to Reproduce (`src/renderer/js/stepsEditor.js`)**:
  - Formatting toolbar inside **QA Defect Hub** with Bold (`Ctrl+B`), Italic (`Ctrl+I`), Strikethrough, Section Heading (`###`), Bullet List (`-`), Numbered List (`1.`), Checklist (`- [ ]`), Indent/Outdent (`Tab`/`Shift+Tab`), Inline Code (`Ctrl+E`), Code Block (```` ``` ````), Quote (`>`), and Divider (`---`).
  - Smart list continuation on `Enter` (automatically increments numbered lists or continues bullets/checklists, and clears empty markers on second `Enter`).
  - Live HTML-escaped Markdown preview toggle, 1-click Copy button, and format-preserving `-Report.md` generation (`bugReportGenerator.js`, `defectReportService.js`).
- **Customizable Global Hotkeys (`src/main/services/hotkeyManager.js`, `src/renderer/js/app.js`)**:
  - Interactive click-and-press shortcut capture for all 5 global actions (including **Draw / Steps** `Desenho / Passos`), widened non-truncated hotkey fields (`165px`), pause/resume OS hotkeys during capture (`hotkey:pause` / `hotkey:resume`), duplicate validation, per-shortcut resilient registration, Reset Defaults button, and dynamic header button tooltips.

### Changed
- **License Migration to GNU GPL v3.0 (`GPL-3.0-or-later`)**:
  - Added canonical [LICENSE](LICENSE) (GNU GPL v3.0) and [NOTICE](NOTICE) preserving attribution to **Thiago Carvalho de Mello**.
  - Added `SPDX-License-Identifier: GPL-3.0-or-later` and copyright headers across all tracked `.js` and `.cs` source files under `src/`.
  - Updated `package.json`, UI About metadata, `README.md`, and `docs/ARCHITECTURE.md` to reflect `GPL-3.0-or-later`, and bundled `LICENSE` + `NOTICE` in release executables.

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
