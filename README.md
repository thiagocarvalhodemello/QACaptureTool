# QACaptureTool 🐛
### DEFECT & SCREEN STUDIO
**Author & Lead Developer:** Thiago Carvalho de Mello  
**License:** MIT  

![QA Bug Emblem](assets/icons/bug-icon.svg)

> **QACaptureTool** is a modern, open-source desktop screen recording and defect documentation application designed specifically for the Quality Assurance (QA), testing, and software engineering community. Engineered from the ground up with a sleek cyber-bug aesthetic, zero proprietary baggage, and one-click defect report generation for Jira, GitHub Issues, and Azure DevOps.

---

## ✨ Key Features

- 🖥️ **Multi-Mode Screen Recording**:
  - **Full Desktop**: Complete monitor capture with all system alerts.
  - **Target Rectangle**: Smoothly resizable floating frame with drag border handles, snap presets (`1080p`, `720p`, `480p`, `1:1`), and dedicated **Minimize**, **Maximize**, and **Close** controls. The center is **completely hollow and click-through**, allowing full interaction with applications underneath. Features an integrated live digital timer next to the REC button.
  - **Application Window**: Pinpoint a single test application, browser, or client.
  - **Game & 3D Engine Mode**: High-framerate 60 FPS recording with low-latency GPU pipeline.
  - **Audio Narration Only**: Records voiceover commentary and system audio without video overhead.
- 🪟 **Hide Program During Recording & Floating Mini Controller**:
  - Automatically minimizes the main window when recording begins to keep your screen clean.
  - Replaces it with a floating, always-on-top pill widget featuring a live timer, Pause/Resume, Snapshot, Stop, and Restore controls.
- 🌐 **Native Multilingual Support**:
  - **International English (`en`)** (Default)
  - **Português do Brasil (`pt-BR`)**
  - **Español (`es`)**
  - Seamlessly switch languages in General Settings and save preferences with instant visual feedback.
- 💾 **Persistent Settings**:
  - Dedicated **Save Settings** buttons in both **General** and **Video & Audio** menus with confirmation banners ensuring configurations remain saved upon reopening.
- 📁 **Complete Library Evidence Management**:
  - Browse past recordings, screenshots, captions, and reports with **Open**, **Show in Explorer**, and **Delete** actions.
- 🎙️ **Speech-to-Text Voiceover Captions**:
  - Automatically generates narration subtitles in standard **WebVTT (`.vtt`)** and **SubRip (`.srt`)** formats, exported alongside the video.
  - Inserts the transcribed narration directly into the Markdown bug report.
- 🟡 **Real-Time Bug Annotations & Numbered Steps**:
  - Press `Ctrl + Shift + D` anytime to trigger the live screen drawing overlay.
  - Use the **Bug Step Badge** tool to click and stamp numbered badges (`①`, `②`, `③`...) directly onto UI buttons to visually document reproduction steps!
  - Freehand Pen, Directed Arrows, and Highlight Boxes.
- 📋 **Automated QA Defect Package Generator**:
  - Generates a rich **Markdown** (`-Report.md`) and **JSON** (`-Report.json`) bug report alongside your recording.
  - Automatically captures environment telemetry: Operating System, CPU model, RAM usage, display resolution, scale factor, and exact timestamps.
- 🎙️ **Dual-Channel Audio & Live VU Meters**:
  - Live visual audio level indicators for system audio (loopback) and microphone voiceover.
- ⌨️ **Global Hotkeys**:
  - `F12`: Start / Stop Recording
  - `Shift + F12`: Pause / Resume Recording
  - `F11`: Instant Defect Screenshot
  - `Ctrl + Shift + D`: Open / Close Screen Annotation & Bug Steps Canvas
- 📦 **Cross-Platform Architecture**:
  - Initial target: **Windows 10 / 11** (x86 and x64 executables).
  - Roadmap: macOS and Linux support.

---

## 🚀 Installation & Running

### Option 1: Running the Windows Executable (.exe)
1. Download `QACaptureTool-Portable-1.0.0-x64.exe` (or `ia32.exe` for 32-bit systems) from `dist/` or GitHub Releases.
2. Double-click to launch—no installation required!

### Option 2: Running from Source Code (Developers)
Make sure you have [Node.js](https://nodejs.org/) (v18 or higher) installed:

```bash
# Clone the repository
git clone https://github.com/your-org/QACaptureTool.git
cd QACaptureTool

# Install dependencies
npm install

# Run core validation tests
npm test

# Launch QACaptureTool
npm start
```

---

## 🛠️ Building Windows Executables (.exe)

```bash
# Build 64-bit portable executable (dist/QACaptureTool-Portable-1.0.0-x64.exe)
npm run build:portable64

# Build 32-bit (x86) portable executable (dist/QACaptureTool-Portable-1.0.0-ia32.exe)
npm run build:portable32

# Build all Windows installers and executables
npm run build:all-win
```

---

## 📖 Documentation Directory

- 📘 [Non-Technical User & Tester Guide](docs/USER_GUIDE.md) — Step-by-step instructions for QA teams.
- 🏗️ [System Architecture Specification](docs/ARCHITECTURE.md) — Technical and IPC deep dive.
- 🗺️ [Cross-Platform Roadmap](docs/CROSS_PLATFORM_ROADMAP.md) — macOS and Linux porting strategy.

---

## 🛡️ License & Legal

QACaptureTool is released under the **MIT License**. All icons, assets, and code are original and free of third-party copyright restrictions.

**Created by Thiago Carvalho de Mello**
