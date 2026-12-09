# Security & Integrity Verification

**QACaptureTool** is free, open-source software licensed under the **GNU General Public License v3.0 (`GPL-3.0-or-later`)**. Every feature, native helper, and updater script is publicly auditable in this repository.

---

## Why Windows SmartScreen Shows "Windows protected your PC"

When running downloaded open-source `.exe` installers on Windows 10/11, Microsoft Defender SmartScreen may show a warning (*"Microsoft Defender SmartScreen prevented an unrecognized app from starting"*). This happens because:

1. **No commercial Authenticode certificate yet**: Commercial EV / Trusted Signing certificates are paid services, so unsigned community builds have no verified commercial publisher metadata.
2. **Per-release reputation reset**: Each newly compiled `.exe` has a brand-new SHA-256 hash that initially has zero download reputation telemetry on Microsoft's servers.
3. **Legitimate OS accessibility/capture hooks**: QACaptureTool bundles `assets/bin/MouseHook.exe` (compiled directly from [`src/main/native/MouseHook.cs`](src/main/native/MouseHook.cs)) to render visual click ripples, cursor highlight halos, double-`CTRL` pointer locator pulses, and target-window tracking bounds (`HWND`).

**SmartScreen "unrecognized app" is not a malware detection.**

---

## Security Architecture Guarantees

- **`src/main/native/MouseHook.cs` (`MouseHook.exe`)**:
  - Uses `WH_MOUSE_LL` (left/right/middle button state + cursor coordinates), `GetAsyncKeyState(VK_CONTROL)` (solely to detect double-`CTRL` for the visual pointer locator), and `DwmGetWindowAttribute`/`GetWindowRect` for window-mode tracking.
  - Performs **zero keylogging**, **zero disk writes**, and **zero network requests**, and can be recompiled directly with the Windows `.NET Framework` `csc.exe` compiler.
- **`src/main/services/updateService.js` (Auto-Updater)**:
  - Queries only official GitHub API endpoints (`api.github.com` / `github.com`) and rejects any download or redirect URL outside `github.com` and `*.githubusercontent.com` (`isTrustedDownloadUrl()`).
  - Never deletes user recordings (`outputDirectory`).
- **`src/main/services/googleDriveService.js` & `secretStoreService.js` (Optional Cloud Upload)**:
  - Uses user-initiated OAuth 2.0 PKCE (`drive.file` scope only), keeps uploads **private by default** (`anyone` link requires explicit user opt-in), encrypts stored tokens/secrets via **Windows DPAPI (`safeStorage`)**, and is **disabled completely in Corporate SI Edition**.
- **`src/main/services/storageService.js`, `systemInfoService.js` & `src/main/index.js` (SI Hardening)**:
  - Enforces `resolveSafeOutputPath()` restricting file operations strictly inside `outputDirectory`, uses native `shell.openPath()`/`showItemInFolder()` (zero `cmd.exe`/`exec` shells), enforces a strict Electron permission allowlist + `Content-Security-Policy` with zero external font requests, and omits `hostname`/`username` from reports by default.
  - See [docs/CORPORATE_SI.md](docs/CORPORATE_SI.md) for full details on **QACaptureTool Corporate** (`QCT-01`–`QCT-11`).
- **`src/main/services/secretStoreService.js` & `databaseService.js` (Integration & DB Credentials)**:
  - Encrypts saved database passwords and API auth credentials on disk using **Windows DPAPI (`electron.safeStorage`)**, allows session-only passwords when saving is unchecked, and enforces **Safe Mode** confirmation before running mutating/destructive SQL (`DELETE`, `UPDATE`, `DROP`, `TRUNCATE`, `ALTER`, `INSERT`, etc.).

---

## How to Verify Any Release Download

### 1. Verify SHA-256 Checksum (`SHA256SUMS.txt`)
Download `SHA256SUMS.txt` alongside the `.exe` from [GitHub Releases](https://github.com/thiagocarvalhodemello/QACaptureTool/releases) and run in PowerShell:

```powershell
Get-FileHash .\QACaptureTool-Setup-1.7.1-x64.exe -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Confirm the printed hash matches `SHA256SUMS.txt` character-for-character.

### 2. Verify GitHub Build Provenance Attestation
Releases built by [`.github/workflows/release.yml`](.github/workflows/release.yml) include cryptographically signed GitHub **Build Provenance Attestations**. Using the [GitHub CLI (`gh`)](https://cli.github.com/):

```powershell
gh attestation verify .\QACaptureTool-Setup-1.7.1-x64.exe --repo thiagocarvalhodemello/QACaptureTool
```

### 3. Build Completely from Source
Anyone can inspect the code and compile the executables locally:

```bash
git clone https://github.com/thiagocarvalhodemello/QACaptureTool.git
cd QACaptureTool
npm ci
npm test
npm run build:win64
```

---

## Reporting Vulnerabilities or False Positives

- **Security issues**: Please open an issue marked security or contact **Thiago Carvalho de Mello** via the repository.
- **Microsoft Defender / SmartScreen false positives**: Maintainers and users can submit any official release `.exe` through the [Microsoft Security Intelligence File Submission](https://www.microsoft.com/en-us/wdsi/filesubmission) portal under **Software developer** → **Incorrectly detected** to help build Microsoft reputation faster.
