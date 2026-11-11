# QACapture — Non-Technical User & Tester Guide 🐛

Welcome to **QACapture**! This guide is written specifically for Quality Assurance (QA) engineers, software testers, product owners, and non-technical team members who need to record clear, professional defect evidence and reproduction videos.

---

## 🌟 What is QACapture?

QACapture is a dedicated screen recording and bug documentation studio inspired by the classic **Bandicam** application, but redesigned from the ground up for software testing workflows. 

Instead of just saving a video file, QACapture automatically pairs your recording with an **instant Defect Report** formatted for Jira, GitHub Issues, Bugzilla, or Azure DevOps—complete with exact steps, system specifications, and timestamps.

---

## 🚀 Quick Start in 3 Steps

1. **Launch QACapture**: Open the application via desktop shortcut or `QACapture.exe`.
2. **Select Your Target**:
   - **Full Desktop**: Records your entire monitor screen.
   - **Target Rectangle**: Opens a floating, resizable green frame. Drag it over the area you want to record.
   - **Application Window**: Choose a single browser or application window.
3. **Press Record (`F12`)**:
   - Click the large red **`REC`** button (or press `F12` on your keyboard).
   - Reproduce the bug or workflow.
   - Press **`REC`** (or `F12`) again to stop. Your video and Markdown bug report are saved instantly!

---

## 🎯 Recording Modes Explained

```
┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐
│   Full Desktop  │   │ Target Rectangle│   │Application Window│
│  Entire display │   │ Floating frame  │   │  Single app only │
└─────────────────┘   └─────────────────┘   └─────────────────┘
```

### 1. Full Desktop Mode
- **When to use**: Testing multi-window flows, system notifications, or when an issue causes desktop popups.
- **How it works**: Records everything displayed on your primary monitor.

### 2. Target Rectangle Mode (Bandicam Style)
- **When to use**: Focusing the developer's attention on a specific component (e.g., a buggy checkout widget or broken modal dialog) while hiding the rest of your screen.
- **Controls on the frame**:
  - Drag the top bar to move the frame anywhere.
  - Pull the edges or corners to resize.
  - Use the size dropdown to snap to standard resolutions (**1080p**, **720p**, **480p**, or **Square 1:1**).
  - Click **REC** directly on the frame to start recording.

### 3. Application Window Mode
- **When to use**: Testing a specific desktop app or browser tab. Only records inside that chosen window.

### 4. Game & 3D App Mode
- **When to use**: Testing WebGL, Unity, Unreal, or DirectX 3D software requiring smooth 60 FPS recording.

### 5. Audio-Only Mode
- **When to use**: Recording voiceover notes, QA meeting observations, or audio-only test feedback.

---

## ✏️ Real-Time Screen Annotation & Numbered Bug Steps

Need to highlight an error on screen while recording? QACapture includes an instant drawing overlay.

Press **`Ctrl + Shift + D`** (or click **Draw / Steps** in the top bar):

| Tool | Icon | Description |
| :--- | :---: | :--- |
| **Pen** | ✏️ | Freehand drawing with red marker to circle defects. |
| **Arrow** | ➡️ | Draw clean arrows pointing directly to the UI defect. |
| **Box** | 🔲 | Draw a red highlight rectangle around error banners or broken elements. |
| **Bug Step** | 🟡 `1`, `2`, `3` | **Click anywhere to drop numbered badges!** Stamp "Step 1", "Step 2", "Step 3" directly onto the buttons you click during bug reproduction. |
| **Clear** | 🧹 | Erases all annotations and resets the step counter. |
| **Close** | ❌ / `Esc` | Exits drawing mode and resumes normal desktop interaction. |

---

## 📋 The QA Defect Hub: One-Click Bug Reports

Before or during your test session, switch to the **QA Defect Hub** tab in the sidebar:

1. **Title**: Enter a brief description (e.g. `Payment button disabled after entering valid coupon`).
2. **Severity**: Choose `Blocker`, `Critical`, `Major`, `Minor`, or `Trivial`.
3. **Steps to Reproduce**: Type or paste the steps (e.g. `1. Open Cart`, `2. Enter code SAVE20`, `3. Observe crash`).
4. **Expected & Actual**: What should have happened vs. what actually happened.

### What QACapture Outputs Automatically:
When you click **Stop Recording**, QACapture creates three files in your output folder:
1. `QACapture_YYYY-MM-DD_HH-mm-ss.webm` — High-definition video recording.
2. `QACapture_YYYY-MM-DD_HH-mm-ss-Report.md` — Formatted Markdown report ready to paste into Jira or GitHub.
3. `QACapture_YYYY-MM-DD_HH-mm-ss-Report.json` — Machine-readable defect file.

### Example Markdown Defect Output:
```markdown
# [BUG-849102] Unexpected crash when clicking Checkout with empty cart

**Severity:** `Major`  
**Captured By:** QACapture Studio (for QA & Test Engineering)  
**Date / Timestamp:** `2026-11-10T21:26:00.000Z`  

## 📋 Steps to Reproduce
1. Launch application under test.
2. Navigate to target module.
3. Click Checkout with empty cart.
4. Observe application freeze.

## 🎯 Expected Result
Validation warning banner appears stating cart is empty.

## ❌ Actual Result
Application throws unhandled exception and freezes.

## 🖥️ System & Test Environment Telemetry
| Property | Value |
| :--- | :--- |
| **Operating System** | Windows 11 (10.0.26100) x64 |
| **Primary Display** | 1920x1080 (Scale: 100%) |
| **Processor (CPU)** | Intel Core Ultra 5 (14 cores) |
| **System Memory (RAM)**| 31.46 GB |

## 🎥 Evidence / Attachments
- **Media File:** `QACapture_2026-11-10_21-26-00.webm`
```

---

## ⌨️ Global Keyboard Shortcuts

These shortcuts work even when QACapture is minimized in the background:

- **`F12`**: Start / Stop Recording
- **`Shift + F12`**: Pause / Resume Recording
- **`F11`**: Take Instant Defect Screenshot
- **`Ctrl + Shift + D`**: Open / Close Screen Annotation & Bug Steps Toolbar
- **`Esc`**: Exit Screen Annotation Toolbar

---

## ❓ Frequently Asked Questions (FAQ)

**Q: Where are my recordings saved?**  
A: By default, in your Windows `Videos\QACapture` folder. You can click the **Videos** button in the top bar anytime to open this folder.

**Q: Does it record both my microphone and computer sound?**  
A: Yes! QACapture records your voice commentary alongside system clicks and alerts, and shows live audio VU meters in the control banner so you know your microphone is working.

**Q: How do I attach recordings to Jira or GitHub?**  
A: Simply drag the generated `.webm` video and open the `.md` report to copy the pre-filled bug ticket description.
