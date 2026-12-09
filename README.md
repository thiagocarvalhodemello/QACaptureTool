# QACaptureTool 🐛
### DEFECT & SCREEN STUDIO
**Author & Lead Developer:** Thiago Carvalho de Mello  
**Current Version:** `1.7.0`  
**License:** GNU GPL v3.0  

![QA Bug Emblem](assets/icons/bug-icon.svg)

> **QACaptureTool** is a modern, open-source desktop screen recording, QA test-data, and defect documentation studio designed specifically for the Quality Assurance (QA), testing, and software engineering community. Engineered with a customizable Light & Dark interface, zero proprietary baggage, and one-click defect report generation + Google Drive sharing for Jira, GitHub Issues, and Azure DevOps.

---

## ✨ Key Features

- 🖥️ **Multi-Mode Screen Recording**:
  - **Full Desktop**: Complete monitor capture with all system alerts.
  - **Target Rectangle**: Smoothly resizable floating frame with drag border handles, snap presets (`1080p`, `720p`, `480p`, `1:1`), and **Minimize / Maximize / Restore / Close** controls. The center is **completely hollow and click-through**, and minimized frames automatically restore on re-selection or recording start.
  - **Application Window**: Pinpoint a single test application, browser, or Remote Desktop (`RDS` / `mstsc.exe`) window — with **live cursor highlight & click-effect compositing** in both the preview and the final video.
  - **Game & 3D Engine Mode**: High-framerate 60 FPS recording with low-latency GPU pipeline.
  - **Audio Narration Only**: Records voiceover commentary and system audio without video overhead.
- 🖱️ **Multi-Monitor Mouse & Click Effects**:
  - Dedicated per-display click-through overlay windows (`cursorOverlay`) across any monitor topology and mixed DPI scales.
  - Persistent cursor highlight halo (custom color & size), left/right/middle click ripples with button indicator icon, and Double-`CTRL` / `Ctrl+Shift+L` vibrating pointer locator.
- ✏️ **Real-Time Bug Annotations, Shapes & Numbered Steps (Usable During Recording)**:
  - Press `Ctrl + Shift + D` or click **Draw / Steps** anytime — **before or during active recording** — across **all connected monitors**.
  - Single-line draggable toolbar with Freehand Pen, **Shapes & Colors menu** (**Rectangle**, **Circle**, **Triangle**, **Arrow**, color swatches + custom picker), and **Bug Step Badge** (`①`, `②`, `③`...) stamps captured directly into your recording.
- 📋 **Test Mass Data Manager (`Massa de Teste`)** — Persistent 1-per-line QA Lists:
  - Dedicated sidebar menu positioned right above **Generators** for quick access during manual testing.
  - Organize **Customers**, **Products**, **Users / Accounts**, **Codes / Coupons**, and custom user lists with **drag-and-drop list reordering**, inline create/rename/delete, duplicate removal, and `.txt`/`.csv` file import.
  - Instant live preview with optional `Label | Value` (or Excel Tab) splitting, **draggable horizontal split-pane divider** (persisted width), search/status filters (*All*, *Pending*, *Used*), automatic copied marker (`✓`), individual 1-click **Copy** buttons, and sequential **Copy Next**.
- 🧪 **Unified QA Generators Menu (`Geradores` with Submenus)** — 100% Offline:
  - **Persons (`Pessoas`)** & **Companies (`Empresas`)**: 4Devs-style Brazilian test data (valid CPFs, CNPJs, RGs, IEs, DDD-matched phones, and **ViaCEP-verified real Correios CEPs**) with 1-click Copy, JSON, and Text export.
  - **Barcode Generator (`Código de Barras`)**: Supports `EAN-13`, `ISBN-13`, `EAN-8`, `UPC-A`, `Code 128`, `Code 39`, `ITF-14`, `ITF`, `Codabar`, and `MSI` with automatic check-digit calculation, random valid generator, `0°`/`90°`/`180°`/`270°` rotation, custom colors/transparent background, **draggable split-pane resizer**, PNG clipboard copy, and PNG/SVG download.
  - **QR Code Generator (`QR Code`)**: Pure-JS ISO/IEC 18004 encoder supporting **URL/Text**, **Wi-Fi**, **Pix Copia e Cola** (EMVCo BCB BR Code with `CRC-16/CCITT-FALSE`), **vCard**, **WhatsApp**, and **Email**, with size, error correction (`L`/`M`/`Q`/`H`), margin, colors, **draggable split-pane resizer**, PNG clipboard copy, and PNG/SVG download.
- 🔌 **Integration & Test Tools (`Integração & Testes` with Submenus)**:
  - **API Tester (`Testes de API`)**: Built-in zero-CORS HTTP/REST client running in the Electron main process with Query Params, Headers, Auth (**Bearer**, **Basic**, **API Key**), Body (**JSON**, **Form URL-Encoded**, **Text**, **XML**), self-signed SSL toggle, redirect handling, formatted/raw/header response inspector, **Copy/Import cURL**, saved requests, and execution history.
  - **Database Query (`Consulta de Banco`)**: Direct SQL query client for **SQL Server (`mssql`)**, **MySQL/MariaDB (`mysql2`)**, and **PostgreSQL (`pg`)** using IP/Host, port, database, instance, user, password, SSL/`TrustServerCertificate`, **Test Connection**, Windows DPAPI-encrypted saved profiles, **Safe Mode** confirmation on mutating SQL (`DELETE`/`UPDATE`/`DROP`/`ALTER`/`INSERT`), filterable result grid, cell copy, and CSV/JSON export.
- 🎨 **Modern Themes & Typography**:
  - **8 curated color themes** (Light default): *Classic Light*, *Warm Paper*, *Arctic Mint*, *Dark Cyber*, *Midnight Indigo*, *Nord Frost*, *Dracula Neon*, and *Emerald Studio*.
  - **5 modern font presets**: *Modern Sans (Inter)*, *Geometric Studio (Plus Jakarta Sans)*, *Tech Display (Space Grotesk)*, *Developer Mono (JetBrains Mono)*, and *Clean Editorial (DM Sans)*.
- ☁️ **Google Drive Cloud Upload (Private by Default) & Corporate ZIP Export**:
  - **Standard Edition**: Connect via browser OAuth 2.0 (PKCE + local loopback) with **Windows DPAPI** encrypted tokens, upload recordings directly from the Library (**private by default**, with explicit opt-in if public link sharing is needed), and refresh tokens automatically.
  - **Corporate SI Edition (`QACaptureTool Corporate`)**: Completely disables Google Drive, OAuth Playground, cloud speech recognition, external updater, and portable builds, replacing Share with 1-click offline **Export ZIP** evidence packaging (`zipExportService.js`) and adding Remote Desktop / Production capture notices. See [Corporate SI Compliance](docs/CORPORATE_SI.md).
- 🪟 **Hide Program During Recording & Floating Mini Controller**:
  - Automatically minimizes the main window when recording begins and provides an always-on-top pill widget with live timer, Pause/Resume, Snapshot, Stop, and Restore controls.
- 🌐 **Native Multilingual Support**:
  - **International English (`en`)**, **Português do Brasil (`pt-BR`)**, and **Español (`es`)**.
- 🎙️ **Speech-to-Text Voiceover Captions & Rich Markdown Defect Packages**:
  - **Rich Steps Editor**: Built-in toolbar in QA Defect Hub with bullet lists, numbered lists, checklists, `Tab`/`Shift+Tab` indentation, bold/italic/strikethrough, inline code, code blocks, quotes, live rendered preview, and automatic list continuation on `Enter`.
  - Generates **WebVTT (`.vtt`)** and **SubRip (`.srt`)** subtitles alongside format-preserving **Markdown** (`-Report.md`) and **JSON** (`-Report.json`) defect reports with OS, CPU, RAM, display topology, and timestamps.
- ⌨️ **Customizable Global Hotkeys** (editable in **General Settings** with Reset Defaults):
  - `F12`: Start / Stop Recording
  - `Shift + F12`: Pause / Resume Recording
  - `F11`: Instant Defect Screenshot
  - `Ctrl + Shift + D`: Open / Close Draw / Steps Canvas (`Desenho / Passos`)
  - `Ctrl + Shift + L`: Trigger Mouse Pointer Locator
- 🔄 **Automatic Version Updater & Clean Reinstall**:
  - Automatically checks GitHub Releases on startup and alerts you when a new version is available.
  - Downloads the matching Windows release (`Setup` or `Portable`) with a permanently visible pinned download progress bar, closes the app cleanly, uninstalls the previous version, clears stale system caches/leftovers without touching your recordings, and installs + launches the new release.
- 📂 **Library Management & Evidence Renaming**:
  - Quick-action toolbar and row buttons with icons (**Open**, **Show**, **Rename**, **Share**, **Delete**) plus safe renaming that keeps companion `.md`/`.json` defect reports and `.vtt`/`.srt` captions synchronized.

---

## 🚀 Installation & Running

### Option 1: Running the Windows Executable (.exe)
1. Choose the release matching your environment from [GitHub Releases](https://github.com/thiagocarvalhodemello/QACaptureTool/releases):
   - **Standard Edition (`v1.7.0` / `dist/standard/`)**: `QACaptureTool-Portable-1.7.0-x64.exe` (portable) or `QACaptureTool-Setup-1.7.0-x64.exe` (Windows NSIS installer).
   - **Corporate SI Edition (`v1.7.0-corporate` / `dist/corporate/`)**: `QACaptureTool-Corporate-Setup-1.7.0-x64.exe` (installed NSIS package compliant with corporate SI audit controls).
2. Double-click to launch or install.

### Option 2: Running from Source Code (Developers)
Make sure you have [Node.js](https://nodejs.org/) (v18 or higher) installed:

```bash
# Clone the repository
git clone https://github.com/thiagocarvalhodemello/QACaptureTool.git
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
# Build Standard Edition: 64-bit Windows Portable & NSIS Setup (output: dist/standard/)
npm run build:win64

# Build 64-bit portable executable only (dist/standard/QACaptureTool-Portable-1.7.0-x64.exe)
npm run build:portable64

# Build 64-bit NSIS setup installer only (dist/standard/QACaptureTool-Setup-1.7.0-x64.exe)
npm run build:setup64

# Build Corporate SI Edition: NSIS Setup only, no portable (output: dist/corporate/QACaptureTool-Corporate-Setup-1.7.0-x64.exe)
npm run build:corp

# Generate SHA-256 manifest for dist/standard/ (or -- --dir=corporate)
npm run checksums
```

---

## 🔐 Security, SmartScreen & Integrity Verification

Because QACaptureTool is an independent open-source project without a paid commercial Authenticode certificate yet, Windows Defender SmartScreen may display *"Windows protected your PC"* on newly published executables until reputation builds up.

- **Reproducible GitHub Actions Builds**: [`.github/workflows/release.yml`](.github/workflows/release.yml) recompiles [`MouseHook.cs`](src/main/native/MouseHook.cs) directly from source, runs `npm test`, packages the `x64` executables, generates `SHA256SUMS.txt`, and publishes cryptographically signed **GitHub Build Provenance Attestations**.
- **Verify Downloaded Checksum (`PowerShell`)**:
  ```powershell
  Get-FileHash .\QACaptureTool-Setup-1.7.0-x64.exe -Algorithm SHA256
  Get-Content .\SHA256SUMS.txt
  ```
- **Verify Build Provenance (`GitHub CLI`)**:
  ```powershell
  gh attestation verify .\QACaptureTool-Setup-1.7.0-x64.exe --repo thiagocarvalhodemello/QACaptureTool
  ```

See [SECURITY.md](SECURITY.md) for full details on native hook auditing, updater URL allowlists, and false-positive reporting.

---

## 📖 Documentation Directory

- 📜 [Changelog](CHANGELOG.md) — Release history and `v1.7.0` highlights.
- 🏢 [Corporate SI Compliance](docs/CORPORATE_SI.md) — Audit remediation (`QCT-01`..`QCT-11`) & Corporate Edition build guide.
- 🔐 [Security & Integrity Verification](SECURITY.md) — SmartScreen explanation, audit notes, and verification commands.
- 📘 [Non-Technical User & Tester Guide](docs/USER_GUIDE.md) — Step-by-step instructions for QA teams.
- 🏗️ [System Architecture Specification](docs/ARCHITECTURE.md) — Technical and IPC deep dive.
- 🗺️ [Cross-Platform Roadmap](docs/CROSS_PLATFORM_ROADMAP.md) — macOS and Linux porting strategy.

---

## 🛡️ License & Legal

QACaptureTool is released under the **GNU General Public License v3.0 (`GPL-3.0-or-later`)**. See [LICENSE](LICENSE) and [NOTICE](NOTICE) for details.

- **Free to use**: Free for personal and commercial use.
- **Attribution & Copyleft**: Any copy, fork, or derivative work must preserve attribution to **Thiago Carvalho de Mello** (`NOTICE` and SPDX headers) and remain open-source under **GPL v3.0** with full source code made available. Closed-source proprietary redistribution of copied code is not permitted.

All icons, assets, and code are original and free of third-party copyright restrictions.

**Created by Thiago Carvalho de Mello**
