# QACaptureTool — Non-Technical User & Tester Guide 🐛

Welcome to **QACaptureTool**! This guide is written specifically for Quality Assurance (QA) engineers, software testers, product owners, and non-technical team members who need to record clear, professional defect evidence and reproduction videos.

**Author & Lead Developer:** Thiago Carvalho de Mello  
**Subtitle:** DEFECT & SCREEN STUDIO  

---

## 🌟 What is QACaptureTool?

QACaptureTool is a dedicated screen recording and bug documentation studio designed from the ground up for software testing workflows. 

Instead of just saving a video file, QACaptureTool automatically pairs your recording with an **instant Defect Report** formatted for Jira, GitHub Issues, Bugzilla, or Azure DevOps—complete with exact reproduction steps, audio narration transcripts, system specifications, and timestamps.

---

## 🚀 Quick Start in 3 Steps

1. **Launch QACaptureTool**: Open the application via desktop shortcut or `QACaptureTool.exe`.
2. **Select Your Target**:
   - **Full Desktop**: Records your entire monitor screen.
   - **Target Rectangle**: Opens a floating, fully resizable green frame. Drag any of its 4 borders or 4 corner handles to adjust the capture area to any size. The inside area is completely hollow/transparent so you can click and interact with applications beneath it!
   - **Application Window**: Choose a single browser or application window.
3. **Press Record (`F12`)**:
   - Click the large red **`REC`** button (or press `F12` on your keyboard).
   - If **Hide program during recording** is enabled, QACaptureTool minimizes automatically so it doesn't clutter your test screen, leaving a sleek floating mini-controller with live timer, Pause, Snapshot, and Stop buttons!
   - Speak your reproduction steps if microphone audio is enabled to auto-generate speech captions (`.vtt` / `.srt`).
   - Press **`REC`** (or `F12` or Stop on the mini controller) to finish. Your video, captions, and Markdown bug report are saved instantly!

---

## 🌐 Language Support (English, Português, Español)

QACaptureTool natively supports 3 languages:
- **International English (`en`)** (Default)
- **Português do Brasil (`pt-BR`)**
- **Español (`es`)**

To change the language:
1. Open the **General** tab in the sidebar.
2. Under **Application Language**, choose your preferred language from the dropdown.
3. Click the green **Save Settings** button. All menus, buttons, and bug ticket templates update immediately, and a visual confirmation banner verifies that changes are saved!

---

## 💾 Persisting Settings ('Save Settings' Buttons)

Both the **General** preferences and the **Video & Audio** configuration tabs feature dedicated green **Save Settings** buttons:
- **General Settings**: Persists language, output folder, caption generation, and the "Hide program during recording" toggle.
- **Video & Audio Settings**: Persists your preferred container format (WebM/MP4), target framerate (60 FPS, 30 FPS, 15 FPS), video bitrate, cursor capture preference, and audio devices.
- Whenever you click Save, a green notification banner (`✓ Settings applied and saved successfully!`) confirms that preferences will remain intact across app restarts.

---

## 🎯 Recording Modes Explained

### 1. Full Desktop Mode
- **When to use**: Testing multi-window flows, system notifications, or when an issue causes desktop popups.
- **How it works**: Records everything displayed on your primary monitor.

### 2. Target Rectangle Mode (Hollow & Smoothly Resizable)
- **When to use**: Focusing attention on a specific component (e.g., a buggy checkout widget or broken modal dialog) while hiding the rest of your screen.
- **Controls & Features**:
  - **Full Resizability**: Drag any of the 4 borders (left, right, bottom) or corner handles to smoothly adjust width and height.
  - **Window Controls**: Includes dedicated **Minimize (`—`)**, **Maximize / Restore (`🗖`)**, and **Close (`✕`)** buttons directly in the top bar.
  - **Hollow Center**: You can click, type, and interact freely with elements inside the green selection area without interference!
  - **Live Timer**: A dedicated digital timer right next to the **REC** and **SNAP** buttons starts ticking the second you press Record.
  - **Preset Snapping**: Use the dropdown to instantly snap to **1080p**, **720p**, **480p**, or **Square (1:1)**.

### 3. Application Window Mode
- **When to use**: Testing a specific desktop app or browser tab. Only records inside that chosen window.

### 4. Game & 3D App Mode
- **When to use**: Testing WebGL, Unity, Unreal, or 3D software requiring smooth 60 FPS recording.

### 5. Audio Narration Only Mode
- **When to use**: Recording voiceover notes, QA meeting observations, or audio-only test feedback.

---

## 🪟 Hide Program During Recording (Floating Mini Controller)

When **Hide program during recording** is checked in General settings:
1. Starting a recording automatically minimizes the main window so it never obstructs your test area or appears in the recording.
2. A sleek, translucent, pill-shaped **Mini Controller** appears on top of your screen:
   - Displays a red pulsing recording status
   - Live recording timer (`00:00:00`)
   - **Pause / Resume** button
   - **Snapshot** button
   - **Stop** button
   - **Restore Full Window** button (to bring back the main application anytime)
3. Upon stopping the recording, the mini controller automatically closes and the main application window restores and focuses for reviewing your recording!

---

## 🎙️ Speech-to-Text Captions (`.vtt` & `.srt`)

When **Generate Captions** is enabled:
1. As you speak into your microphone during the test session, QACaptureTool captures your voiceover in real-time.
2. Upon stopping the recording, it automatically exports:
   - `QACaptureTool_timestamp-Captions.vtt` (Standard WebVTT for web players and video embeds)
   - `QACaptureTool_timestamp-Captions.srt` (Standard SubRip for media players)
3. It also appends the full transcript directly into your Markdown bug report under the `Voiceover Narration Transcript` section!

---

## 📁 Library Management (Open, Show, Rename, Share & Delete)

The **Library** tab lets you review and organize all your test evidence:
- **Open**: Plays the video or opens the screenshot/report in your default viewer.
- **Show**: Reveals the item highlighted in Windows Explorer.
- **Rename**: Safely renames the file along with its companion Markdown/JSON reports and `.vtt`/`.srt` caption files.
- **Share**: Uploads the recording or screenshot to your connected Google Drive account and copies a public link.
- **Delete**: Safely removes the recording file along with its paired Markdown report and caption files after a confirmation prompt.

---

## ✏️ Real-Time Screen Annotation, Shapes & Numbered Bug Steps

Press **`Ctrl + Shift + D`** (or click **Draw / Steps** in the top bar) — **now available both before AND during active recording on any connected monitor**:

| Tool | Icon | Description |
| :--- | :---: | :--- |
| **Pen** | ✏️ | Freehand drawing using the selected color to circle or underline defects. |
| **Shapes & Colors Menu** | 🔷 ▾ | Dropdown menu with **Box** (`🔲`), **Circle** (`⭕`), **Triangle** (`🔺`), **Arrow** (`➡️`), preset color swatches, and a custom color picker. |
| **Bug Step** | 🟡 `1`, `2`, `3` | **Click anywhere to drop numbered badges!** Stamp "Step 1", "Step 2", "Step 3" directly onto the buttons you click during bug reproduction. |
| **Clear** | 🧹 | Erases all annotations across all monitors and resets the step counter. |
| **Close** | ❌ / `Esc` | Exits drawing mode and resumes normal desktop interaction. |

---

## 🖱️ Multi-Monitor Mouse Effects & Application Window / RDS Capture

- **Multi-Monitor Overlays**: Cursor highlight halos, left/right/middle click ripples, and the pointer locator (`Ctrl + Shift + L` or double-`CTRL`) render cleanly on primary and secondary monitors, even with mixed DPI scaling.
- **Application Window & RDS Mode**: When recording a single window (such as Remote Desktop / `RDS`), QACaptureTool composites the cursor highlight and click ripples directly onto both the **Target Stream Preview** and the recorded video.

---

## 📋 Test Mass Data Manager (`Massa de Teste`)

Open **Test Mass Data** (`Massa de Teste`) directly in the left sidebar (above **Generators**):

- **Customizable & Reorderable Lists**: Switch between **Clientes**, **Produtos**, **Usuários / Contas**, and **Códigos / Cupons**, create/rename/delete custom lists inline, or **drag and drop list tabs horizontally** to reorder them.
- **1 Item Per Line & Excel/Pipe Splitting**: Type or paste values (1 per line), import `.txt`/`.csv` files, or remove duplicates in 1 click. Enable **Split `Label | Value` (or Excel Tab)** when each line has a description + value (e.g., `001 Customer Name | 12345678909`) so only the value is copied.
- **Resizable Split Panels**: Drag the center vertical handle between **List Data** and **Quick Copy Preview** horizontally to adjust panel widths (double-click the handle to reset).
- **Fast Individual Copy & Queue Tracking**: Click **Copy** on any item (or use **Copy Next** to walk through items sequentially without repeating used entries), filter by **All / Pending / Used**, or reset copied status anytime.

---

## 🧪 Unified QA Generators Menu (`Geradores`)

Click **Generators** (`Geradores`) in the left sidebar to expand its four 100% offline submenus:

- **Persons (`Pessoas`) & Companies (`Empresas`)**:
  - **UF-Consistent Test Data**: Generates mathematically valid **CPF**, **CNPJ**, **RG**, **Inscrição Estadual**, DDD-matched phones, and **ViaCEP-verified real Correios CEPs** paired with matching street, neighborhood, and city.
  - **One-Click Copy**: Copy any single field, **Copy JSON**, or **Copy Text**.
- **Barcode (`Código de Barras`)**:
  - Supports **EAN-13**, **ISBN-13**, **EAN-8**, **UPC-A**, **Code 128**, **Code 39**, **ITF-14**, **ITF**, **Codabar**, and **MSI** with automatic check-digit calculation and a **Generate Valid** button.
  - Customize bar width/height, rotation (`0°`/`90°`/`180°`/`270°`), colors, transparent background, custom captions, and **drag the horizontal split divider** to resize configuration vs. preview panels, then export via **Copy Code**, **Copy PNG**, **Download PNG**, or **Download SVG**.
- **QR Code**:
  - Choose between **URL / Text**, **Wi-Fi**, **Pix** (EMVCo BR Code + *Pix Copia e Cola*), **Contact (vCard)**, **WhatsApp**, and **Email**.
  - Customize pixel size, error-correction level (`L`, `M`, `Q`, `H`), margin, colors, transparent background, captions, and **drag the horizontal split divider** to resize panels, then export via **Copy Payload**, **Copy PNG**, **Download PNG**, or **Download SVG**.

---

## 🔌 Integration & Test Tools (`Integração & Testes`)

Expand **Integration & Tests** (`Integração & Testes`) in the left sidebar to access built-in API and Database testing tools:

- **API Tester (`Testes de API`)**:
  - Choose the HTTP method (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`), enter the endpoint URL, configure **Params**, **Headers**, **Auth** (**Bearer**, **Basic**, **API Key**), **Body** (**JSON** with *Format JSON*, **Form**, **Text**, **XML**), and SSL/timeout options.
  - Click **Send** (`Ctrl + Enter`) to view colored HTTP status, response time (`ms`), payload size, and formatted/raw/header tabs, or use **Copy/Import cURL**, **Saved Requests**, and **Recent History**.
- **Database Query (`Consulta de Banco`)**:
  - Select **SQL Server (MSSQL)**, **MySQL / MariaDB**, or **PostgreSQL**, enter **IP/Hostname**, **Port**, **Database/Schema**, **Instance** (MSSQL), **Username**, **Password**, and SSL/`TrustServerCertificate` flags, then click **Test Connection**.
  - Paste or write SQL in the query editor and press **Run Query** (`Ctrl + Enter`). **Safe Mode** automatically asks for confirmation on `DELETE`, `UPDATE`, `DROP`, `TRUNCATE`, or `ALTER`.
  - Click any table cell to copy its value, filter results live, or export with **Copy JSON** / **Export CSV**.

---

## 🔄 Automatic Version Updater (Clean Reinstall)

- **Startup Check**: At launch, QACaptureTool checks GitHub Releases (`thiagocarvalhodemello/QACaptureTool`) automatically (can be toggled in **General → Application Updates**). You can also check manually in **General** or **About**.
- **Clean Update Pipeline**: When you click **Download & Clean Install**, QACaptureTool downloads the matching Windows `Setup` or `Portable` `.exe`, closes all windows completely, uninstalls the previous version (requesting UAC elevation when installed in `Program Files`), clears stale caches/temp leftovers without ever touching your recordings folder (and preserving preferences unless unchecked), installs the new version, and relaunches automatically.

---

## 🔐 Security, SmartScreen & Download Verification

Because QACaptureTool is an open-source project without a paid commercial Authenticode certificate yet, Windows Defender SmartScreen may show *"Windows protected your PC"* on newly released builds until community reputation builds up. This is an *"unrecognized publisher"* warning rather than a malware detection:

- **Verify SHA-256 Checksum**: Download `SHA256SUMS.txt` from the GitHub Release and compare it with `Get-FileHash .\QACaptureTool-Setup-1.7.1-x64.exe -Algorithm SHA256`.
- **Full Audit & Corporate Edition Details**: See [SECURITY.md](../SECURITY.md) and [CORPORATE_SI.md](CORPORATE_SI.md) for source guarantees (`MouseHook.cs`, DPAPI credential encryption, path isolation, CSP) and Corporate SI controls (`QACaptureTool Corporate`).

---

## 🎨 Modern Color Themes & Typography

In **General** settings (or via the header `🌙` / `☀️` quick toggle):

- **8 Color Themes**: *Classic Light* (Default), *Warm Paper*, *Arctic Mint*, *Dark Cyber*, *Midnight Indigo*, *Nord Frost*, *Dracula Neon*, and *Emerald Studio*.
- **5 Typography Presets**: *Modern Sans (Inter / Segoe UI)*, *Geometric Studio (Plus Jakarta Sans)*, *Tech Display (Space Grotesk)*, *Developer Mono (JetBrains Mono)*, and *Clean Editorial (DM Sans)* with a live preview box.

---

## ☁️ Google Drive Cloud Sharing & Offline Corporate ZIP Export

- **Standard Edition**:
  1. Open **Settings** or click **Share** on any item in **Library**.
  2. Click **Continue with Google** (with a Google Cloud Desktop OAuth Client ID configured for direct browser login) or paste an OAuth token; credentials are encrypted locally via **Windows DPAPI**.
  3. By default, uploaded evidence stays **private to your Google account** (`chkGdrivePublicLink` unchecked). Enable the checkbox only if you intentionally need an `"anyone with link"` URL.
- **Corporate SI Edition (`QACaptureTool Corporate`)**:
  - Cloud uploads, external updater checks, and remote speech recognition are disabled by policy. Click **Export ZIP** on any item in **Library** to package the recording and companion reports/subtitles into a local `<name>-EvidencePackage.zip` file.

---

## ⌨️ Global Keyboard Shortcuts

- **`F12`**: Start / Stop Recording
- **`Shift + F12`**: Pause / Resume Recording
- **`F11`**: Take Instant Defect Screenshot
- **`Ctrl + Shift + D`**: Open / Close Screen Annotation & Bug Steps Toolbar (works before and during recording)
- **`Ctrl + Shift + L`** (or double-`CTRL`): Trigger Mouse Pointer Locator
- **`Esc`**: Exit Screen Annotation Toolbar
