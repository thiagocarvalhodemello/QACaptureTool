# QACapture System Architecture Specification

## 1. Architectural Philosophy & Overview

**QACapture** is engineered following **Clean Architecture** and **Hexagonal Architecture (Ports and Adapters)** principles. It separates low-level operating system bindings, capture streams, and storage from presentation and business logic.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                              │
│   (Dashboard Renderer, Selection Frame Overlay, Drawing Tool Canvas)   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ IPC (contextBridge, Async Events)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      Application & Domain Core                         │
│   (Recording Controller, Hotkey Manager, Telemetry Inspector, Bug Hub) │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│  Capture Engine  │      │  Audio Mixer     │      │ Storage Service  │
│  (Desktop, WGC,  │      │  (System Audio   │      │ (Defect Reports, │
│  Windows, Audio) │      │  + Mic WASAPI)   │      │ Media Files)     │
└──────────────────┘      └──────────────────┘      └──────────────────┘
```

---

## 2. Process Separation & Security Boundary

QACapture enforces strict Chromium/Electron security boundaries:

1. **Main Process (`src/main/`)**:
   - Holds OS-level privileges.
   - Manages window lifecycles (`mainWindow`, `selectionOverlay`, `drawingOverlay`).
   - Registers global keyboard hooks via `globalShortcut`.
   - Accesses file system storage and system hardware telemetry.
2. **Preload Scripts (`src/preload/`)**:
   - Enforces `contextIsolation: true` and `nodeIntegration: false`.
   - Securely exposes targeted APIs via `contextBridge.exposeInMainWorld()`.
   - Prevents unauthorized remote script execution or arbitrary node execution.
3. **Renderer Process (`src/renderer/`)**:
   - Sandboxed browser environment for the UI.
   - Manages WebRTC MediaStreams, Web Audio API context, and HTML5 Canvas drawing.

---

## 3. Core Modules & Responsibilities

### 3.1 Recording & Media Pipeline (`src/renderer/js/recorder.js`)
- **Video Source Ingestion**: Queries `desktopCapturer.getSources()` to obtain display and window stream IDs.
- **Audio Mixing Subsystem**: Utilizes the Web Audio API (`AudioContext.createMediaStreamDestination()`) to merge:
  - System audio loopback (speakers/headphones).
  - Microphone audio input with optional auto-gain.
- **MediaRecorder Packaging**: Compresses incoming video and audio frames into standard VP9/Opus WebM or H.264 streams with configurable bitrates (4 Mbps – 12 Mbps) and framerates (15 – 60 FPS).
- **Timecode & Size Estimator**: Emits heartbeat events every 250ms with elapsed time (`HH:MM:SS`) and estimated file size.

### 3.2 Bandicam-Style Floating Rectangle (`src/main/windows/selectionOverlay.js`)
- Employs a transparent, frameless, always-on-top window.
- The inner viewport has `pointer-events: none` and hollow transparency, allowing users to interact with underlying applications while clearly marking the bounding box.
- The top header provides direct REC / Snapshot controls and dimension snapping (`1080p`, `720p`, `480p`, `Square`).

### 3.3 Screen Drawing & Bug Step Canvas (`src/renderer/overlays/drawing.html`)
- Transparent fullscreen canvas positioned over the primary display.
- Implements vector and raster drawing algorithms:
  - Freehand Pen (`round` line join/cap)
  - Directed Vector Arrows
  - Bounding Rectangles
  - **Numbered QA Step Badges**: Auto-incrementing circular badges (`①`, `②`, `③`...) for step-by-step bug reproduction tagging.

### 3.4 Telemetry & Defect Generation (`src/main/services/defectReportService.js`)
- Gathers hardware and OS specifications:
  - OS distribution, build number, and kernel architecture.
  - Multi-monitor topology and primary display scale factor.
  - CPU model, core count, and physical/available RAM.
- Combines user-entered test case details (title, severity, steps, expected/actual outcomes) with telemetry into formatted **Markdown** and **JSON** files.

---

## 4. Packaging & Target Specifications

The application uses `electron-builder` to produce self-contained Windows distributions:

- **Windows 64-bit (x64)**:
  - Portable Executable: `dist/QACapture-Portable-1.0.0-x64.exe`
  - NSIS Setup Installer: `dist/QACapture-Setup-1.0.0-x64.exe`
- **Windows 32-bit (x86 / ia32)**:
  - Portable Executable: `dist/QACapture-Portable-1.0.0-ia32.exe`
  - NSIS Setup Installer: `dist/QACapture-Setup-1.0.0-ia32.exe`
