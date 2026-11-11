# QACaptureTool System Architecture Specification

**Application Name:** QACaptureTool  
**Subtitle:** DEFECT & SCREEN STUDIO  
**Lead Developer & Author:** Thiago Carvalho de Mello  
**License:** MIT  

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

### 3.4 Recording & Audio Pipeline (`src/renderer/js/recorder.js`)
- **Video Source Ingestion**: Queries `desktopCapturer.getSources()` to obtain display and window stream IDs.
- **Audio Mixing Subsystem**: Utilizes the Web Audio API (`AudioContext.createMediaStreamDestination()`) to merge system sound and microphone voiceover into a unified stream.
- **MediaRecorder Packaging**: Compresses frames into VP9/Opus WebM or H.264 streams with configurable bitrates (4 Mbps – 12 Mbps) and framerates (15 – 60 FPS).

### 3.5 Telemetry & Defect Generation (`src/main/services/defectReportService.js`)
- Gathers hardware and OS specifications:
  - OS distribution, build number, and kernel architecture.
  - Multi-monitor topology and primary display scale factor.
  - CPU model, core count, and physical/available RAM.
- Combines user-entered test case details, voiceover transcript, and telemetry into formatted **Markdown** and **JSON** files.

---

## 4. Packaging & Target Specifications

The application uses `electron-builder` to produce self-contained Windows distributions:

- **Windows 64-bit (x64)**:
  - Portable Executable: `dist/QACaptureTool-Portable-1.0.0-x64.exe`
  - NSIS Setup Installer: `dist/QACaptureTool-Setup-1.0.0-x64.exe`
- **Windows 32-bit (x86 / ia32)**:
  - Portable Executable: `dist/QACaptureTool-Portable-1.0.0-ia32.exe`
  - NSIS Setup Installer: `dist/QACaptureTool-Setup-1.0.0-ia32.exe`
