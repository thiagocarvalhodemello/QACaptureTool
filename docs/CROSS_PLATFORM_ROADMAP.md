# QACaptureTool Cross-Platform Roadmap: macOS & Linux Ports

**Project Name:** QACaptureTool  
**Subtitle:** DEFECT & SCREEN STUDIO  
**Lead Developer & Author:** Thiago Carvalho de Mello  

## Overview

QACaptureTool's core architecture was intentionally selected to enable rapid, seamless cross-platform deployment. Because the presentation layer, localization dictionary, speech captions engine, and state machine are built on standard Web standards and Electron, the user interface, drawing overlay, bug reporting engine, and defect templates are already 100% cross-platform.

This document outlines the targeted native platform abstractions and porting milestones for **macOS** and **Linux**.

---

## 1. Platform Capture Architecture Matrix

| Capability | Windows (v1.0 Release) | macOS (Phase 2 Target) | Linux (Phase 3 Target) |
| :--- | :--- | :--- | :--- |
| **Screen Ingestion** | Windows Graphics Capture / Desktop Duplication | Apple `ScreenCaptureKit` (macOS 12.3+) | `PipeWire` Portal / X11 XComposite |
| **Window Capture** | DWM Window Handle / WGC | CGWindowList / ScreenCaptureKit | XGetImage / Wayland Screencast Portal |
| **System Audio** | WASAPI Loopback Capture | CoreAudio Process Tap / ScreenCaptureKit Audio | PipeWire Audio Loopback / PulseAudio Monitor |
| **Microphone** | WASAPI Input | CoreAudio HAL / AVCaptureDevice | ALSA / PulseAudio Source |
| **Speech Captions** | Web Speech API | Web Speech API / SFSpeechRecognizer | Web Speech API / Vosk / Whisper.cpp |
| **Hotkeys** | Windows RegisterHotkey API | Carbon Event Hotkeys / Accessibility API | X11 XGrabKey / Wayland Global Shortcuts |
| **Packaging Target** | `.exe` (Portable & NSIS Setup) | `.dmg` / `.app` (Universal Apple Silicon + Intel) | `.AppImage` / `.deb` / `.rpm` |

---

## 2. macOS Porting Plan (Phase 2)

### Prerequisites & Permissions:
- Screen Recording Permission (`kTCCServiceScreenCapture`).
- Accessibility API Permission (for global hotkeys and mouse tracking).
- Microphone Permission (`kTCCServiceMicrophone`).

### Technical Steps:
1. **ScreenCaptureKit Integration**:
   - Modern macOS (Monterey 12.3+, Ventura, Sonoma, Sequoia) provides `ScreenCaptureKit`, offering ultra-low CPU overhead and native exclusion of QACaptureTool's own UI windows.
2. **Audio Mixing**:
   - `ScreenCaptureKit` natively bundles process and system audio into the video stream, eliminating the need for virtual audio driver cables.
3. **Packaging Configuration in `package.json`**:
   ```json
   "mac": {
     "target": ["dmg", "zip"],
     "category": "public.app-category.developer-tools",
     "hardenedRuntime": true,
     "gatekeeperAssess": false
   }
   ```
4. **Commands**:
   - `npm run build:mac` (Builds `.dmg` for both `arm64` and `x64`).

---

## 3. Linux Porting Plan (Phase 3)

### Linux Ecosystem Considerations:
- Support both **Wayland** (modern standard in Ubuntu, Fedora, Debian) and **X11** (legacy/standard).

### Technical Steps:
1. **Desktop Ingestion via PipeWire & XDG Desktop Portal**:
   - Use `desktopCapturer` with Wayland PipeWire remote stream negotiation (`org.freedesktop.portal.ScreenCast`).
2. **Audio Monitoring**:
   - PulseAudio / PipeWire monitor sources (`pactl` or WebRTC loopback stream).
3. **Packaging Configuration**:
   ```json
   "linux": {
     "target": ["AppImage", "deb", "rpm"],
     "category": "Development"
   }
   ```
4. **Commands**:
   - `npm run build:linux` (Outputs `.AppImage` and `.deb`).

---

## 4. Release Checklist Prior to Multi-Platform Rollout

- [x] Initial Windows Release verified and functional.
- [x] Author & Branding updated to Thiago Carvalho de Mello & QACaptureTool.
- [x] Multilingual support (English, Portuguese, Spanish) verified.
- [x] Speech captions generator verified.
- [x] Automated core tests passing.
- [ ] macOS ScreenCaptureKit permissions handler test.
- [ ] Wayland Portal compatibility test on Ubuntu 24.04 LTS.
- [ ] Cross-platform GitHub Actions CI workflow for multi-OS binary publishing.
