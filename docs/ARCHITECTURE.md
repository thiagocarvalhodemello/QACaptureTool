# QACaptureTool System Architecture Specification

**Application Name:** QACaptureTool  
**Subtitle:** DEFECT & SCREEN STUDIO  
**Lead Developer & Author:** Thiago Carvalho de Mello  
**License:** GNU GPL v3.0  

---

## 1. Architectural Philosophy & Overview

**QACaptureTool** is engineered following **Clean Architecture** and **Hexagonal Architecture (Ports and Adapters)** principles. It separates low-level operating system bindings, capture streams, and storage from presentation and business logic.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                              │
│   (Dashboard Renderer, Selection Frame Overlay, Drawing Tool Canvas)   │
│   - Multi-Language Localization Engine (en, pt-BR, es)                 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ IPC (contextBridge, Async Events)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      Application & Domain Core                         │
│   (Recording Controller, Hotkey Manager, Telemetry Inspector, Bug Hub) │
│   - Speech-to-Text Captions Subsystem (.vtt / .srt)                    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│  Capture Engine  │      │  Audio Mixer     │      │ Storage Service  │
│  (Desktop, WGC,  │      │  (System Audio   │      │ (Defect Reports, │
│  Windows, Audio) │      │  + Mic WASAPI)   │      │ Subtitles, Media)│
└──────────────────┘      └──────────────────┘      └──────────────────┘
```

---

## 2. Process Separation & Security Boundary

QACaptureTool enforces strict Chromium/Electron security boundaries:

1. **Main Process (`src/main/`)**:
   - Holds OS-level privileges.
   - Manages window lifecycles (`mainWindow`, `selectionOverlay`, `drawingOverlay`).
   - Registers global keyboard hooks via `globalShortcut`.
   - Controls mouse event pass-through dynamically via `setIgnoreMouseEvents`.
   - Accesses file system storage and system hardware telemetry.
2. **Preload Scripts (`src/preload/`)**:
   - Enforces `contextIsolation: true` and `nodeIntegration: false`.
   - Securely exposes targeted APIs via `contextBridge.exposeInMainWorld()`.
   - Prevents unauthorized remote script execution or arbitrary node execution.
3. **Renderer Process (`src/renderer/`)**:
   - Sandboxed browser environment for the UI.
   - Manages WebRTC MediaStreams, Web Audio API context, and HTML5 Canvas drawing.
   - Handles client-side i18n translation rendering and Web Speech narration transcription.

---

## 3. Core Modules & Subsystems

### 3.1 Hollow Target Rectangle (`src/main/windows/selectionOverlay.js`)
- Employs a transparent, frameless, always-on-top window.
- **Click-Through Hollow Interaction**:
  - The top control bar (`.selection-header`) listens to mouse events for window dragging, resolution presets, and buttons.
  - The inner viewport (`.selection-viewport`) triggers `setIgnoreMouseEvents(true, { forward: true })` on hover.
  - All mouse clicks, double clicks, scrolls, and drag selections pass directly through to whatever desktop application or browser lies beneath!
- **Integrated Timer**: Displays a synchronized digital timer next to the `REC` and `SNAP` buttons, updated by `recorder:tick` IPC events.

### 3.2 Speech-to-Text & Subtitle Generator (`src/renderer/js/captionGenerator.js`)
- Listens to spoken audio concurrently during recording sessions using the Web Speech API.
- Converts recognized speech segments into structured timestamps: `{ startMs, endMs, text }`.
- Automatically formats and exports standard **WebVTT (`.vtt`)** and **SubRip (`.srt`)** subtitle tracks, and appends the transcript into defect reports.

### 3.3 Internationalization (i18n) Engine (`src/renderer/js/i18n.js`)
- Centralized dictionary providing full translations for:
  - English (`en`)
  - Brazilian Portuguese (`pt-BR`)
  - Spanish (`es`)
- Dynamically updates text content, input placeholders, and tooltip titles across the application without requiring a restart.

### 3.4 Recording, Audio & Window Compositing Pipeline (`src/renderer/js/recorder.js`, `src/renderer/js/cursorEffectsRenderer.js`)
- **Video Source Ingestion**: Queries `desktopCapturer.getSources()` to obtain display and window stream IDs.
- **Direct & WebCodecs Pipelines**:
  - Uses direct native GPU tracks for Full Desktop and 60 FPS Game modes, and WebCodecs `TransformStream` (`MediaStreamTrackProcessor` / `MediaStreamTrackGenerator`) for Target Rectangle cropping.
  - When capturing an Application Window (`window:<HWND>:0`) with mouse effects active, `CursorEffectsRenderer` composites cursor highlights, click ripples, button indicators, and pointer locators directly onto both the live preview canvas and recorded `VideoFrame`s using live `HWND` DIP bounds.
- **Audio Mixing Subsystem**: Utilizes the Web Audio API (`AudioContext.createMediaStreamDestination()`) to merge system sound and microphone voiceover into a unified stream.
- **MediaRecorder Packaging**: Compresses frames into VP9/Opus WebM or H.264 MP4 streams (with Bandicam-rule `mvhd`/`mdhd` timescale patching) at configurable bitrates (4 Mbps – 12 Mbps) and framerates (15 – 60 FPS).

### 3.5 Per-Display Cursor & Drawing Overlays (`src/main/windows/cursorOverlay.js`, `src/main/windows/drawingOverlay.js`, `src/main/native/MouseHook.cs`)
- **Mixed-DPI Multi-Monitor Architecture**: Instead of a single oversized `BrowserWindow` across the virtual desktop (which Windows clamps or mis-scales across differing DPIs), both `cursorOverlay.js` and `drawingOverlay.js` spawn one frameless, transparent, `screen-saver`-level `BrowserWindow` per connected display (`screen.getAllDisplays()`).
- **Native Win32 Mouse & Window Hook (`MouseHook.cs`)**: Compiled to `assets/bin/MouseHook.exe`; uses `SetProcessDpiAwarenessContext` (Per-Monitor DPI Aware v2), `WH_MOUSE_LL` + `GetAsyncKeyState` polling, double-CTRL locator detection, and `DwmGetWindowAttribute`/`GetWindowRect` tracking (`W:<hwnd>` -> `WB:...` converted via `screen.screenToDipRect`).
- **Live Recording Annotations**: `drawingOverlay.js` supports freehand pen, shapes (rectangle, circle, triangle, arrow), custom colors, and bug step badges synchronized across all monitors via `drawing:syncState` and `drawing:clearAll`, remaining enabled during active recordings.

### 3.6 Unified Offline QA Generators (`testDataGenerator.js`, `barcodeGenerator.js`, `qrCodeGenerator.js`)
- **Person & Company Test Data (`testDataGenerator.js`)**: Generates structurally valid Brazilian Person and Company records (CPF, CNPJ, RG, IE, phones, and ViaCEP-verified real CEPs with matching address metadata per UF) with zero network dependency.
- **Barcode Generator (`barcodeGenerator.js`)**: Encodes `EAN13`, `ISBN13`, `EAN8`, `UPCA`, `CODE128`, `CODE39`, `ITF14`, `ITF`, `CODABAR`, and `MSI` with automatic check-digit calculation and crisp Canvas/SVG rendering (`0°`/`90°`/`180°`/`270°`).
- **QR Code Generator (`qrCodeGenerator.js`)**: Pure-JS ISO/IEC 18004 encoder (Versions `1`–`40`, Reed-Solomon GF(256), ECC `L`/`M`/`Q`/`H`) with payload builders for URL/Text, Wi-Fi, Pix EMVCo BR Code (`crc16CcittFalse`), vCard, WhatsApp, and Email.
- All four generators are organized in a collapsible **Generators** (`#navGroupGenerators`) sidebar accordion menu.

### 3.7 Google Drive OAuth & Cloud Sharing (`src/main/services/googleDriveService.js`)
- Implements loopback HTTP OAuth 2.0 with PKCE (`S256`), OAuth Playground token validation via `/drive/v3/about` (supporting `drive.file`-only scopes), automatic `refresh_token` renewal, multipart file upload, public link permissioning, and Windows `rundll32.exe` external browser fallback.

### 3.8 Telemetry, Defect Generation & Modern Theming (`src/main/services/defectReportService.js`, `src/renderer/css/main.css`)
- Gathers hardware and OS specifications (OS distribution, build number, multi-monitor topology, CPU model, physical/available RAM) into formatted **Markdown** and **JSON** files.
- CSS custom-property theming engine supporting 8 color themes (`data-theme` + `data-color-scheme`) and 5 font presets (`data-font`) persisted in user config.

### 3.9 Automatic GitHub Updater & Clean Reinstall Pipeline (`src/main/services/updateService.js`)
- Queries GitHub Releases (`releases/latest`, with HTTP redirect fallback) and compares semantic versions (`compareVersions`) against the active `installMode` (`installed`, `portable`, or `dev`).
- Streams verified HTTPS `.exe` downloads (`isTrustedDownloadUrl`) with real-time IPC progress (`updater:progress`).
- Spawns a detached console pipeline (`launch-update.cmd` + UTF-8 BOM `apply-update.ps1`), calls `forceQuitForUpdate()` (`BrowserWindow.destroy()` + `app.exit(0)`), elevates via UAC when installed under `Program Files`, runs synchronous NSIS uninstallation (`/S _?=...`), cleans caches/leftovers while protecting `outputDirectory`, silently installs the new version, and relaunches in the standard user desktop token.

### 3.10 Test Mass Data Manager (`src/renderer/js/testMassManager.js`)
- Pure-JS UMD module managing persistent categorized QA test lists (`config.testMass` in `storageService.js`).
- Handles 1-item-per-line parsing (`parseLines`), optional `|` or `\t` label/value extraction, deduplication (`deduplicateText`), search & status filtering (`filterItems`), sequential queue selection (`getNextUnusedItem`), targeted line removal (`removeLineAtIndex`), and drag-and-drop list reordering (`reorderCategories`), paired with a resizable flex split layout (`#tmSplitResizer`).

### 3.11 Integration & Test Tools (`apiTesterService.js`, `databaseService.js`, `secretStoreService.js`, `integrationHelpers.js`, `integrationToolsUI.js`)
- **`apiTesterService.js`**: Executes HTTP/REST calls directly in Node (`http`/`https`) bypassing CORS restrictions, decompressing `gzip`/`deflate`/`br`, handling redirects, Bearer/Basic/API Key auth, JSON/Form/Text/XML bodies, and self-signed SSL bypass options.
- **`databaseService.js`**: Lazy-loads pure-JS database drivers (`mssql`, `mysql2/promise`, `pg`) for connection probing (`testConnection`) and query execution (`executeQuery`) with `analyzeSqlSafety()` destructive-SQL guardrails and normalized multi-result-set serialization.
- **`secretStoreService.js`**: Uses Windows DPAPI (`electron.safeStorage`) in `storageService.js` (`protectIntegrationConfig` / `revealIntegrationConfig` / `protectGoogleDriveConfig` / `revealGoogleDriveConfig`) so saved database passwords, API tokens, and OAuth tokens are encrypted at rest.
- **`integrationHelpers.js` & `integrationToolsUI.js`**: Pure-JS cURL builder/parser, RFC 4180 CSV exporter, result filter helpers, and interactive UI controllers for `#tab-api-tester` and `#tab-db-query`.

### 3.12 Edition Policy, SI Hardening & Offline ZIP Packaging (`securityPolicyService.js`, `zipExportService.js`, `edition.json`)
- **`securityPolicyService.js` & `edition.json`**: Governs runtime and build-time policies separating `standard` vs `corporate` editions (`allowGoogleDrive`, `allowAutoUpdater`, `allowCloudSpeechRecognition`, `defaultAudioCaptureEnabled`, `warnOnRemoteDesktopCapture`, `allowMachineIdentityInReports`).
- **`zipExportService.js`**: Pure-JS CRC-32 + Deflate archive generator producing `<baseName>-EvidencePackage.zip` locally for Corporate environments without cloud upload.
- **Renderer Isolation & Sandboxing**: Strict `<meta http-equiv="Content-Security-Policy">` across `index.html` and `overlays/*.html` with local system font stacks, Electron `setPermissionCheckHandler`/`setPermissionRequestHandler` allowlists, and `resolveSafeOutputPath()` validation in `storageService.js`.

---

## 4. Packaging & Target Specifications

The application uses `electron-builder` to produce separated self-contained Windows distributions (explicitly excluding `src/temp/**` runtime config from `app.asar`):

- **Standard Edition (`dist/standard/` via `npm run build:win64`)**:
  - Portable Executable: `dist/standard/QACaptureTool-Portable-1.7.1-x64.exe`
  - NSIS Setup Installer: `dist/standard/QACaptureTool-Setup-1.7.1-x64.exe`
  - Release Integrity Manifest: `dist/standard/SHA256SUMS.txt` generated via `npm run checksums`
- **Corporate SI Edition (`dist/corporate/` via `npm run build:corp` & `electron-builder.corporate.json`)**:
  - NSIS Setup Installer (no portable): `dist/corporate/QACaptureTool-Corporate-Setup-1.7.1-x64.exe`
  - Release Integrity Manifest: `dist/corporate/SHA256SUMS-Corporate.txt`
- **Automated CI & Provenance**: [`.github/workflows/release.yml`](../.github/workflows/release.yml) compiles `MouseHook.cs` from source, runs `npm test`, packages the corresponding edition (`v*` for Standard, `v*-corporate` for Corporate SI), generates checksums, and publishes GitHub Build Provenance Attestations.
