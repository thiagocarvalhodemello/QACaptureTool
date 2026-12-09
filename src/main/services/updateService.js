// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { URL } = require('url');
const electron = require('electron');
const storageService = require('./storageService');
const securityPolicyService = require('./securityPolicyService');

const app = (typeof electron === 'object' && electron && electron.app) ? electron.app : null;

const DEFAULT_REPO_OWNER = 'thiagocarvalhodemello';
const DEFAULT_REPO_NAME = 'QACaptureTool';

const TRUSTED_DOWNLOAD_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com'
]);

function parseRepoSlug(repoField) {
  let rawUrl = '';
  if (typeof repoField === 'string') {
    rawUrl = repoField.trim();
  } else if (repoField && typeof repoField.url === 'string') {
    rawUrl = repoField.url.trim();
  }
  const match = rawUrl.match(/github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?\/?$/i);
  if (match) {
    return { owner: match[1], repo: match[2] };
  }
  return { owner: DEFAULT_REPO_OWNER, repo: DEFAULT_REPO_NAME };
}

function normalizeVersion(ver) {
  const clean = String(ver || '').trim().replace(/^v/i, '');
  const [corePart, ...preParts] = clean.split('-');
  const coreNums = corePart.split('.').map(n => {
    const parsed = parseInt(n, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  });
  while (coreNums.length < 3) coreNums.push(0);
  const pre = preParts.join('-').trim();
  return { coreNums, pre };
}

function compareVersions(a, b) {
  const va = normalizeVersion(a);
  const vb = normalizeVersion(b);
  const maxLen = Math.max(va.coreNums.length, vb.coreNums.length);
  for (let i = 0; i < maxLen; i++) {
    const na = va.coreNums[i] || 0;
    const nb = vb.coreNums[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  if (!va.pre && vb.pre) return 1;
  if (va.pre && !vb.pre) return -1;
  if (va.pre && vb.pre) {
    const cmp = va.pre.localeCompare(vb.pre, undefined, { numeric: true, sensitivity: 'base' });
    return cmp > 0 ? 1 : (cmp < 0 ? -1 : 0);
  }
  return 0;
}

function isTrustedDownloadUrl(targetUrl) {
  try {
    const parsed = new URL(String(targetUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return TRUSTED_DOWNLOAD_HOSTS.has(host) || host.endsWith('.githubusercontent.com');
  } catch (_) {
    return false;
  }
}

function normalizeAsset(asset) {
  if (!asset) return null;
  const downloadUrl = asset.browser_download_url || asset.downloadUrl || '';
  const name = asset.name || (downloadUrl ? path.basename(downloadUrl.split('?')[0]) : '');
  const size = Number(asset.size) || 0;
  if (!name || !downloadUrl) return null;
  return { name, downloadUrl, size };
}

function selectReleaseAsset(assets = [], installMode = 'installed', arch = process.arch) {
  const list = Array.isArray(assets) ? assets.map(normalizeAsset).filter(Boolean) : [];
  const exeAssets = list.filter(a => /\.exe$/i.test(a.name) && !/\.blockmap$/i.test(a.name));
  if (exeAssets.length === 0) {
    return { selected: null, setupAsset: null, portableAsset: null };
  }

  const archTag = arch === 'ia32' ? 'ia32' : 'x64';
  const archFiltered = exeAssets.filter(a => new RegExp(archTag, 'i').test(a.name));
  const pool = archFiltered.length > 0 ? archFiltered : exeAssets;

  const portableAsset = pool.find(a => /portable/i.test(a.name)) || exeAssets.find(a => /portable/i.test(a.name)) || null;
  const setupAsset = pool.find(a => /(setup|installer)/i.test(a.name))
    || exeAssets.find(a => /(setup|installer)/i.test(a.name))
    || pool.find(a => !/portable/i.test(a.name))
    || null;

  let selected = null;
  if (installMode === 'portable') {
    selected = portableAsset || setupAsset || pool[0];
  } else {
    selected = setupAsset || pool.find(a => !/portable/i.test(a.name)) || pool[0];
  }

  return { selected, setupAsset, portableAsset };
}

function readPackageJson() {
  try {
    const pkgPath = path.join(__dirname, '../../../package.json');
    if (fs.existsSync(pkgPath)) {
      return JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    }
  } catch (_) {}
  return {};
}

class UpdateService {
  constructor() {
    this.activeDownload = null;
  }

  getRepoSlug() {
    const pkg = readPackageJson();
    return parseRepoSlug(pkg.repository);
  }

  getRepoUrl() {
    const { owner, repo } = this.getRepoSlug();
    return `https://github.com/${owner}/${repo}`;
  }

  getCurrentVersion() {
    const pkg = readPackageJson();
    if (pkg.version) return String(pkg.version).trim();
    if (app && typeof app.getVersion === 'function') return app.getVersion();
    return '1.2.0';
  }

  detectInstallContext() {
    const isPackaged = !!(app && app.isPackaged);
    const portableExePath = process.env.PORTABLE_EXECUTABLE_FILE || '';
    const portableDir = process.env.PORTABLE_EXECUTABLE_DIR
      || (portableExePath ? path.dirname(portableExePath) : '');

    let installMode = 'dev';
    let installDir = '';

    if (portableExePath) {
      installMode = 'portable';
      installDir = portableDir;
    } else if (isPackaged) {
      installMode = 'installed';
      installDir = path.dirname(process.execPath);
    }

    const userDataDir = app
      ? app.getPath('userData')
      : path.join(os.homedir(), 'AppData', 'Roaming', 'QACaptureTool');

    return {
      isPackaged,
      installMode,
      installDir,
      portableExePath,
      portableDir,
      execPath: process.execPath,
      userDataDir
    };
  }

  fetchJson(targetUrl, headers = {}, timeoutMs = 12000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, val) => {
        if (!settled) {
          settled = true;
          fn(val);
        }
      };

      const req = https.get(targetUrl, { headers }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          if (!isTrustedDownloadUrl(nextUrl)) {
            return done(reject, new Error('Untrusted redirect target'));
          }
          return this.fetchJson(nextUrl, headers, timeoutMs).then(
            val => done(resolve, val),
            err => done(reject, err)
          );
        }

        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              done(resolve, JSON.parse(body));
            } catch (parseErr) {
              done(reject, new Error(`Invalid JSON response from GitHub: ${parseErr.message}`));
            }
          } else {
            const err = new Error(`GitHub API HTTP ${res.statusCode}`);
            err.statusCode = res.statusCode;
            done(reject, err);
          }
        });
      });

      req.on('error', err => done(reject, err));
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error('GitHub update check timed out'));
      });
    });
  }

  fetchLatestTagFallback(owner, repo, timeoutMs = 12000) {
    const latestPageUrl = `https://github.com/${owner}/${repo}/releases/latest`;
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, val) => {
        if (!settled) {
          settled = true;
          fn(val);
        }
      };

      const req = https.get(latestPageUrl, {
        headers: { 'User-Agent': `QACaptureTool-Updater/${this.getCurrentVersion()}` }
      }, (res) => {
        res.resume();
        const loc = res.headers.location || '';
        const tagMatch = loc.match(/\/releases\/tag\/([^/?#]+)/i);
        if (res.statusCode >= 300 && res.statusCode < 400 && tagMatch) {
          const tagName = decodeURIComponent(tagMatch[1]);
          const ver = tagName.replace(/^v/i, '');
          const setupName = `QACaptureTool-Setup-${ver}-x64.exe`;
          const portableName = `QACaptureTool-Portable-${ver}-x64.exe`;
          return done(resolve, {
            tag_name: tagName,
            name: `QACaptureTool ${tagName}`,
            body: '',
            html_url: `https://github.com/${owner}/${repo}/releases/tag/${encodeURIComponent(tagName)}`,
            published_at: '',
            assets: [
              {
                name: setupName,
                browser_download_url: `https://github.com/${owner}/${repo}/releases/download/${encodeURIComponent(tagName)}/${setupName}`,
                size: 0
              },
              {
                name: portableName,
                browser_download_url: `https://github.com/${owner}/${repo}/releases/download/${encodeURIComponent(tagName)}/${portableName}`,
                size: 0
              }
            ]
          });
        }
        done(reject, new Error(`GitHub releases fallback HTTP ${res.statusCode}`));
      });

      req.on('error', err => done(reject, err));
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error('GitHub releases fallback timed out'));
      });
    });
  }

  async checkForUpdates() {
    const currentVersion = this.getCurrentVersion();
    const { owner, repo } = this.getRepoSlug();
    const repoUrl = `https://github.com/${owner}/${repo}`;
    const ctx = this.detectInstallContext();

    if (!securityPolicyService.getSecurityPolicy().allowAutoUpdater) {
      return {
        success: false,
        disabledByPolicy: true,
        currentVersion,
        installMode: ctx.installMode,
        error: 'Auto-updater is disabled by Corporate SI Policy.',
        repoUrl
      };
    }

    try {
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/releases/latest`;
      let releaseData;
      try {
        releaseData = await this.fetchJson(apiUrl, {
          'User-Agent': `QACaptureTool-Updater/${currentVersion}`,
          'Accept': 'application/vnd.github+json'
        });
      } catch (apiErr) {
        if (apiErr.statusCode === 403 || apiErr.statusCode === 429) {
          releaseData = await this.fetchLatestTagFallback(owner, repo);
        } else {
          throw apiErr;
        }
      }

      const tagName = releaseData.tag_name || '';
      const latestVersion = String(tagName).replace(/^v/i, '').trim() || currentVersion;
      const updateAvailable = compareVersions(latestVersion, currentVersion) > 0;
      const { selected, setupAsset, portableAsset } = selectReleaseAsset(releaseData.assets || [], ctx.installMode);

      return {
        success: true,
        currentVersion,
        latestVersion,
        tagName,
        releaseName: releaseData.name || `v${latestVersion}`,
        releaseNotes: releaseData.body || '',
        releaseUrl: releaseData.html_url || `${repoUrl}/releases/latest`,
        publishedAt: releaseData.published_at || '',
        updateAvailable,
        installMode: ctx.installMode,
        selectedAsset: selected,
        assets: {
          setup: setupAsset,
          portable: portableAsset
        },
        repoUrl
      };
    } catch (err) {
      return {
        success: false,
        currentVersion,
        installMode: ctx.installMode,
        error: err && err.message ? err.message : 'Failed to check for updates',
        repoUrl
      };
    }
  }

  downloadUpdate({ downloadUrl, fileName, expectedSize = 0 } = {}, onProgress = null) {
    if (!securityPolicyService.getSecurityPolicy().allowAutoUpdater) {
      return Promise.resolve({ success: false, disabledByPolicy: true, error: 'Auto-updater is disabled by Corporate SI Policy.' });
    }
    if (this.activeDownload) {
      return Promise.resolve({ success: false, error: 'Download already in progress.' });
    }
    if (!isTrustedDownloadUrl(downloadUrl)) {
      return Promise.resolve({ success: false, error: 'Untrusted or invalid download URL.' });
    }

    const downloadsDir = path.join(os.tmpdir(), 'QACaptureTool-Updater', 'downloads');
    fs.mkdirSync(downloadsDir, { recursive: true });

    const safeFileName = path.basename(String(fileName || 'QACaptureTool-Update.exe').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_'));
    const finalPath = path.join(downloadsDir, safeFileName);
    const partPath = `${finalPath}.part`;

    try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch (_) {}
    try { if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath); } catch (_) {}

    const state = {
      cancelled: false,
      req: null,
      fileStream: null,
      partPath
    };
    this.activeDownload = state;

    return new Promise((resolve) => {
      let settled = false;
      const finish = (payload) => {
        if (settled) return;
        settled = true;
        if (this.activeDownload === state) {
          this.activeDownload = null;
        }
        resolve(payload);
      };

      const startTime = Date.now();
      let lastEmit = 0;

      const requestUrl = (currentUrl, redirectsLeft) => {
        if (state.cancelled) {
          return finish({ success: false, cancelled: true, error: 'Download cancelled.' });
        }
        if (!isTrustedDownloadUrl(currentUrl)) {
          return finish({ success: false, error: 'Redirected to an untrusted URL.' });
        }

        const req = https.get(currentUrl, {
          headers: {
            'User-Agent': `QACaptureTool-Updater/${this.getCurrentVersion()}`,
            'Accept': 'application/octet-stream'
          }
        }, (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) {
              return finish({ success: false, error: 'Too many redirects while downloading update.' });
            }
            const nextUrl = new URL(res.headers.location, currentUrl).toString();
            return requestUrl(nextUrl, redirectsLeft - 1);
          }

          if (res.statusCode !== 200) {
            res.resume();
            return finish({ success: false, error: `Download failed with HTTP ${res.statusCode}.` });
          }

          const contentLength = parseInt(res.headers['content-length'] || '0', 10) || Number(expectedSize) || 0;
          let downloadedBytes = 0;

          const fileStream = fs.createWriteStream(partPath);
          state.fileStream = fileStream;

          const emitProgress = (force = false) => {
            if (typeof onProgress !== 'function') return;
            const now = Date.now();
            if (!force && now - lastEmit < 120) return;
            lastEmit = now;
            const elapsedSec = Math.max(0.1, (now - startTime) / 1000);
            const speedBps = Math.round(downloadedBytes / elapsedSec);
            const percent = contentLength > 0
              ? Math.min(100, Math.round((downloadedBytes / contentLength) * 100))
              : 0;
            onProgress({
              phase: 'downloading',
              percent,
              downloadedBytes,
              totalBytes: contentLength,
              speedBps
            });
          };

          res.on('data', (chunk) => {
            downloadedBytes += chunk.length;
            emitProgress(false);
          });

          res.on('error', (err) => {
            try { fileStream.close(); } catch (_) {}
            try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch (_) {}
            finish({ success: false, cancelled: state.cancelled, error: err.message || 'Download stream error.' });
          });

          fileStream.on('error', (err) => {
            try { req.destroy(); } catch (_) {}
            try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch (_) {}
            finish({ success: false, error: err.message || 'Failed to write downloaded update.' });
          });

          fileStream.on('finish', () => {
            fileStream.close(() => {
              if (state.cancelled) {
                try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch (_) {}
                return finish({ success: false, cancelled: true, error: 'Download cancelled.' });
              }

              try {
                const stat = fs.statSync(partPath);
                if (stat.size < 1024 * 1024) {
                  try { fs.unlinkSync(partPath); } catch (_) {}
                  return finish({ success: false, error: 'Downloaded file is smaller than expected (corrupted or blocked).' });
                }
                if (expectedSize > 0 && stat.size !== expectedSize) {
                  try { fs.unlinkSync(partPath); } catch (_) {}
                  return finish({ success: false, error: `Downloaded file size mismatch (${stat.size} vs ${expectedSize}).` });
                }

                fs.renameSync(partPath, finalPath);
                emitProgress(true);
                if (typeof onProgress === 'function') {
                  onProgress({
                    phase: 'downloaded',
                    percent: 100,
                    downloadedBytes: stat.size,
                    totalBytes: stat.size,
                    filePath: finalPath
                  });
                }
                return finish({ success: true, filePath: finalPath, size: stat.size });
              } catch (fsErr) {
                return finish({ success: false, error: fsErr.message || 'Failed to finalize downloaded file.' });
              }
            });
          });

          res.pipe(fileStream);
        });

        state.req = req;
        req.on('error', (err) => {
          try { if (state.fileStream) state.fileStream.close(); } catch (_) {}
          try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch (_) {}
          finish({ success: false, cancelled: state.cancelled, error: state.cancelled ? 'Download cancelled.' : (err.message || 'Network error.') });
        });

        req.setTimeout(30000, () => {
          req.destroy(new Error('Download connection timed out.'));
        });
      };

      requestUrl(downloadUrl, 10);
    });
  }

  cancelDownload() {
    if (!this.activeDownload) {
      return { success: true, wasActive: false };
    }
    const state = this.activeDownload;
    state.cancelled = true;
    try { if (state.req) state.req.destroy(); } catch (_) {}
    try { if (state.fileStream) state.fileStream.close(); } catch (_) {}
    try { if (state.partPath && fs.existsSync(state.partPath)) fs.unlinkSync(state.partPath); } catch (_) {}
    this.activeDownload = null;
    return { success: true, wasActive: true };
  }

  buildPowerShellUpdateScript() {
    return `param(
    [Parameter(Mandatory = $true)]
    [string]$PlanPath,
    [switch]$Elevated
)

$ErrorActionPreference = 'Continue'
try { $Host.UI.RawUI.WindowTitle = 'QACaptureTool Updater' } catch {}

$updaterRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$logPath = Join-Path $updaterRoot 'last-update.log'

function Write-Log {
    param(
        [string]$Message,
        [string]$Color = 'Gray'
    )
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $line = "[$ts] $Message"
    try {
        Add-Content -LiteralPath $logPath -Value $line -Encoding UTF8
    } catch {}
    Write-Host $line -ForegroundColor $Color
}

function Test-IsAdmin {
    try {
        $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
        $principal = New-Object Security.Principal.WindowsPrincipal($identity)
        return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    } catch {
        return $false
    }
}

function Test-DirWritable {
    param([string]$DirPath)
    if ([string]::IsNullOrWhiteSpace($DirPath)) { return $true }
    try {
        if (-not (Test-Path -LiteralPath $DirPath)) { return $true }
        $probe = Join-Path $DirPath ([System.Guid]::NewGuid().ToString() + '.tmp')
        [System.IO.File]::WriteAllText($probe, 'ok')
        Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue
        return $true
    } catch {
        return $false
    }
}

function Test-SafeAppFolder {
    param([string]$CandidatePath)
    if ([string]::IsNullOrWhiteSpace($CandidatePath)) { return $false }
    try {
        $resolved = [System.IO.Path]::GetFullPath($CandidatePath.TrimEnd('\\'))
        $root = [System.IO.Path]::GetPathRoot($resolved).TrimEnd('\\')
        if ($resolved -eq $root) { return $false }
        $leaf = Split-Path -Leaf $resolved
        if ([string]::IsNullOrWhiteSpace($leaf)) { return $false }
        $forbidden = @(
            'Windows', 'System32', 'Users', 'Program Files', 'Program Files (x86)',
            'Programs', 'AppData', 'Roaming', 'Local', 'Temp', 'Desktop', 'Documents', 'Videos'
        )
        if ($forbidden -contains $leaf) { return $false }
        return ($leaf -like '*QACaptureTool*')
    } catch {
        return $false
    }
}

function Remove-SafeItem {
    param([string]$TargetPath)
    if ([string]::IsNullOrWhiteSpace($TargetPath)) { return }
    if (Test-Path -LiteralPath $TargetPath) {
        try {
            Remove-Item -LiteralPath $TargetPath -Recurse -Force -ErrorAction SilentlyContinue
            Write-Log "  Removed: $TargetPath" 'DarkGray'
        } catch {
            Write-Log "  Warning removing $TargetPath : $($_.Exception.Message)" 'Yellow'
        }
    }
}

try {
    if (-not $Elevated) {
        if (Test-Path -LiteralPath $logPath) {
            Remove-Item -LiteralPath $logPath -Force -ErrorAction SilentlyContinue
        }
    }

    if (-not (Test-Path -LiteralPath $PlanPath)) {
        throw "Update plan file not found: $PlanPath"
    }

    $plan = Get-Content -Raw -LiteralPath $PlanPath -Encoding UTF8 | ConvertFrom-Json

    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  QACaptureTool - Clean Update Pipeline (v$($plan.latestVersion))" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Log "Starting update: mode=$($plan.installMode), elevated=$Elevated, admin=$(Test-IsAdmin), keepUserConfig=$($plan.keepUserConfig)" 'Cyan'

    if (-not (Test-Path -LiteralPath $plan.downloadedFile)) {
        throw "Downloaded update package not found: $($plan.downloadedFile)"
    }

    $resolvedInstallDir = if ($plan.installDir) { $plan.installDir } else { '' }
    if ($plan.installMode -eq 'installed' -and (-not $Elevated) -and (-not (Test-IsAdmin))) {
        $needsElevation = $false
        if ($resolvedInstallDir) {
            if ($resolvedInstallDir -like '*Program Files*' -or (-not (Test-DirWritable $resolvedInstallDir))) {
                $needsElevation = $true
            }
        }
        if ($needsElevation) {
            Write-Log "Administrator privileges required for '$resolvedInstallDir'. Requesting UAC elevation..." 'Yellow'
            $psExe = Join-Path $env:SystemRoot 'System32\\WindowsPowerShell\\v1.0\\powershell.exe'
            $elevArgs = '-NoProfile -ExecutionPolicy Bypass -File "' + $MyInvocation.MyCommand.Path + '" -PlanPath "' + $PlanPath + '" -Elevated'
            try {
                Start-Process -FilePath $psExe -ArgumentList $elevArgs -Verb RunAs
                exit 0
            } catch {
                Write-Log "UAC elevation declined or failed; continuing in current context: $($_.Exception.Message)" 'Yellow'
            }
        }
    }

    # [1/4] Wait for application and hooks to exit
    Write-Log "[1/4] Waiting for QACaptureTool to exit cleanly..." 'White'
    $deadline = (Get-Date).AddSeconds(8)
    while ((Get-Date) -lt $deadline) {
        $alive = $false
        if ($plan.appPid -and (Get-Process -Id $plan.appPid -ErrorAction SilentlyContinue)) {
            $alive = $true
        }
        $qaProcs = Get-Process -Name 'QACaptureTool' -ErrorAction SilentlyContinue
        if ($qaProcs) { $alive = $true }
        if (-not $alive) { break }
        Start-Sleep -Milliseconds 350
    }

    # Force stop any remaining QACaptureTool or MouseHook processes so locked DLLs never block uninstall
    $remainingQa = Get-Process -Name 'QACaptureTool' -ErrorAction SilentlyContinue
    if ($remainingQa) {
        foreach ($proc in $remainingQa) {
            try {
                Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
                Write-Log "  Force stopped QACaptureTool (PID $($proc.Id))" 'Yellow'
            } catch {}
        }
        try {
            Start-Process -FilePath 'taskkill.exe' -ArgumentList '/F /IM QACaptureTool.exe /T' -NoNewWindow -Wait -ErrorAction SilentlyContinue
        } catch {}
    }

    $mouseHooks = Get-Process -Name 'MouseHook' -ErrorAction SilentlyContinue
    if ($mouseHooks) {
        foreach ($mh in $mouseHooks) {
            try {
                $mhPath = $mh.Path
                if (([string]::IsNullOrWhiteSpace($mhPath)) -or ($mhPath -like '*QACaptureTool*')) {
                    Stop-Process -Id $mh.Id -Force -ErrorAction SilentlyContinue
                    Write-Log "  Stopped MouseHook (PID $($mh.Id))" 'Yellow'
                }
            } catch {}
        }
        try {
            Start-Process -FilePath 'taskkill.exe' -ArgumentList '/F /IM MouseHook.exe /T' -NoNewWindow -Wait -ErrorAction SilentlyContinue
        } catch {}
    }

    $waitKill = (Get-Date).AddSeconds(5)
    while ((Get-Date) -lt $waitKill) {
        if (-not (Get-Process -Name 'QACaptureTool' -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 250
    }
    Start-Sleep -Milliseconds 500

    # [2/4] Uninstall previous version
    Write-Log "[2/4] Removing previous version..." 'White'
    if ($plan.installMode -eq 'installed') {
        $uninstallerPath = $null

        if ($resolvedInstallDir -and (Test-Path -LiteralPath $resolvedInstallDir)) {
            $directUninst = Join-Path $resolvedInstallDir 'Uninstall QACaptureTool.exe'
            if (Test-Path -LiteralPath $directUninst) {
                $uninstallerPath = $directUninst
            } else {
                $foundUninst = Get-ChildItem -LiteralPath $resolvedInstallDir -Filter 'Uninstall*.exe' -File -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($foundUninst) { $uninstallerPath = $foundUninst.FullName }
            }
        }

        if (-not $uninstallerPath) {
            $regPaths = @(
                'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
                'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
                'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
            )
            foreach ($rp in $regPaths) {
                $entries = Get-ItemProperty -Path $rp -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '*QACaptureTool*' }
                foreach ($entry in $entries) {
                    $rawCmd = if ($entry.QuietUninstallString) { $entry.QuietUninstallString } else { $entry.UninstallString }
                    if ($rawCmd) {
                        if ($rawCmd -match '"([^"]+\\.exe)"') {
                            $candidate = $matches[1]
                        } else {
                            $candidate = ($rawCmd -split '\\s+/')[0].Trim('"')
                        }
                        if ($candidate -and (Test-Path -LiteralPath $candidate)) {
                            $uninstallerPath = $candidate
                            if (-not $resolvedInstallDir -and $entry.InstallLocation) {
                                $resolvedInstallDir = $entry.InstallLocation.TrimEnd('\\')
                            }
                            break
                        }
                    }
                }
                if ($uninstallerPath) { break }
            }
        }

        if ($uninstallerPath -and (Test-Path -LiteralPath $uninstallerPath)) {
            $uDir = if ($resolvedInstallDir) { $resolvedInstallDir } else { Split-Path -Parent $uninstallerPath }
            Write-Log "  Running NSIS uninstaller: $uninstallerPath" 'Cyan'
            $uninstArgs = "/S _?=$uDir"
            $p = Start-Process -FilePath $uninstallerPath -ArgumentList $uninstArgs -Wait -PassThru -ErrorAction SilentlyContinue
            if ($p) {
                Write-Log "  Uninstaller exited with code $($p.ExitCode)" 'Gray'
            }
            Start-Sleep -Seconds 2
        } else {
            Write-Log "  No NSIS uninstaller executable found; proceeding to leftover folder cleanup." 'Yellow'
        }

        if (Test-SafeAppFolder -CandidatePath $resolvedInstallDir) {
            if (Test-Path -LiteralPath $resolvedInstallDir) {
                Write-Log "  Cleaning residual installation directory: $resolvedInstallDir" 'Gray'
                Remove-SafeItem -TargetPath $resolvedInstallDir
            }
        }
    } elseif ($plan.installMode -eq 'portable') {
        Write-Log "  Portable mode detected: skipping system uninstaller." 'Gray'
        Start-Sleep -Milliseconds 600
    } else {
        Write-Log "  Development mode detected: skipping uninstall step." 'Gray'
    }

    # [3/4] Clean system leftovers & caches (preserving user recordings/outputDirectory)
    Write-Log "[3/4] Cleaning system caches and installation leftovers..." 'White'
    if (Test-SafeAppFolder -CandidatePath $plan.userDataDir) {
        if (Test-Path -LiteralPath $plan.userDataDir) {
            $cacheItems = @(
                'Cache', 'Code Cache', 'GPUCache', 'DawnGraphiteCache', 'DawnWebGPUCache',
                'Crashpad', 'blob_storage', 'Service Worker', 'Session Storage',
                'Shared Dictionary', 'VideoDecodeStats', 'WebStorage', 'Network',
                'Local Storage', 'IndexedDB', 'DIPS', 'DIPS-wal', 'SharedStorage',
                'SharedStorage-wal', 'Trust Tokens', 'Trust Tokens-journal',
                'TransportSecurity', 'Preferences', 'Local State'
            )
            foreach ($ci in $cacheItems) {
                Remove-SafeItem -TargetPath (Join-Path $plan.userDataDir $ci)
            }

            Get-ChildItem -LiteralPath $plan.userDataDir -File -ErrorAction SilentlyContinue | Where-Object {
                $_.Name -like '*.log' -or $_.Name -like '*.tmp'
            } | ForEach-Object {
                Remove-SafeItem -TargetPath $_.FullName
            }

            if (-not $plan.keepUserConfig) {
                Remove-SafeItem -TargetPath (Join-Path $plan.userDataDir 'qacapture_config.json')
                Remove-SafeItem -TargetPath (Join-Path $plan.userDataDir 'qacapture_history.json')
                $remainingUserFiles = Get-ChildItem -LiteralPath $plan.userDataDir -Force -ErrorAction SilentlyContinue
                if (-not $remainingUserFiles) {
                    Remove-SafeItem -TargetPath $plan.userDataDir
                }
            } else {
                Write-Log "  Preserved user configuration files in $($plan.userDataDir)" 'DarkCyan'
            }
        }
    }

    if ($env:LOCALAPPDATA) {
        Remove-SafeItem -TargetPath (Join-Path $env:LOCALAPPDATA 'qacapturetool-updater')
        $localCacheDir = Join-Path $env:LOCALAPPDATA 'QACaptureTool'
        if ((Test-SafeAppFolder -CandidatePath $localCacheDir) -and ($localCacheDir -ne $resolvedInstallDir)) {
            Remove-SafeItem -TargetPath $localCacheDir
        }
    }

    $tempDir = [System.IO.Path]::GetTempPath()
    if ($tempDir -and (Test-Path -LiteralPath $tempDir)) {
        Get-ChildItem -LiteralPath $tempDir -Filter '~nsu*' -ErrorAction SilentlyContinue | ForEach-Object {
            Remove-SafeItem -TargetPath $_.FullName
        }
        $normalizedUpdaterRoot = [System.IO.Path]::GetFullPath($updaterRoot).TrimEnd('\\')
        Get-ChildItem -LiteralPath $tempDir -Filter 'QACaptureTool*' -ErrorAction SilentlyContinue | ForEach-Object {
            $cand = [System.IO.Path]::GetFullPath($_.FullName).TrimEnd('\\')
            if ($cand -ne $normalizedUpdaterRoot) {
                Remove-SafeItem -TargetPath $_.FullName
            }
        }
    }

    if ($plan.installMode -eq 'installed') {
        $hkcuEntries = Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '*QACaptureTool*' }
        foreach ($entry in $hkcuEntries) {
            $instLoc = $entry.InstallLocation
            if ([string]::IsNullOrWhiteSpace($instLoc) -or (-not (Test-Path -LiteralPath $instLoc))) {
                try {
                    Remove-Item -LiteralPath $entry.PSPath -Recurse -Force -ErrorAction SilentlyContinue
                    Write-Log "  Removed stale registry uninstall entry: $($entry.PSChildName)" 'DarkGray'
                } catch {}
            }
        }

        $shortcutDirs = @(
            [Environment]::GetFolderPath('Desktop'),
            (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs')
        )
        $wsh = New-Object -ComObject WScript.Shell -ErrorAction SilentlyContinue
        if ($wsh) {
            foreach ($sDir in $shortcutDirs) {
                if ($sDir -and (Test-Path -LiteralPath $sDir)) {
                    Get-ChildItem -LiteralPath $sDir -Filter '*QACaptureTool*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
                        try {
                            $sc = $wsh.CreateShortcut($_.FullName)
                            if ($sc.TargetPath -and (-not (Test-Path -LiteralPath $sc.TargetPath))) {
                                Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
                                Write-Log "  Removed broken shortcut: $($_.FullName)" 'DarkGray'
                            }
                        } catch {}
                    }
                }
            }
        }
    }

    # [4/4] Install and launch the new version
    Write-Log "[4/4] Installing QACaptureTool v$($plan.latestVersion)..." 'White'
    $launchExe = $null

    if ($plan.installMode -eq 'installed') {
        $targetDir = if ($resolvedInstallDir) { $resolvedInstallDir } elseif ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA 'Programs\\QACaptureTool' } else { '' }
        $installArgs = if ($targetDir) { "/S /D=$targetDir" } else { '/S' }
        Write-Log "  Running installer silently ($installArgs)..." 'Cyan'
        $instProc = Start-Process -FilePath $plan.downloadedFile -ArgumentList $installArgs -Wait -PassThru -ErrorAction SilentlyContinue

        $candidateExes = @()
        if ($targetDir) { $candidateExes += (Join-Path $targetDir 'QACaptureTool.exe') }
        if ($env:LOCALAPPDATA) { $candidateExes += (Join-Path $env:LOCALAPPDATA 'Programs\\QACaptureTool\\QACaptureTool.exe') }
        if ($env:ProgramFiles) { $candidateExes += (Join-Path $env:ProgramFiles 'QACaptureTool\\QACaptureTool.exe') }
        $pfX86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
        if ($pfX86) { $candidateExes += (Join-Path $pfX86 'QACaptureTool\\QACaptureTool.exe') }

        foreach ($ce in $candidateExes) {
            if (Test-Path -LiteralPath $ce) {
                $launchExe = $ce
                break
            }
        }

        if (-not $instProc -or $instProc.ExitCode -ne 0 -or (-not $launchExe)) {
            Write-Log "  Silent install needs elevation or user confirmation; launching interactive installer..." 'Yellow'
            Start-Process -FilePath $plan.downloadedFile -Wait
            foreach ($ce in $candidateExes) {
                if (Test-Path -LiteralPath $ce) {
                    $launchExe = $ce
                    break
                }
            }
        }
    } elseif ($plan.installMode -eq 'portable') {
        $targetDir = if ($plan.portableDir) { $plan.portableDir } else { Split-Path -Parent $plan.portableExePath }
        $targetName = if ($plan.targetFileName) { $plan.targetFileName } else { Split-Path -Leaf $plan.downloadedFile }
        $targetPortablePath = Join-Path $targetDir $targetName
        Copy-Item -LiteralPath $plan.downloadedFile -Destination $targetPortablePath -Force
        Write-Log "  Updated portable executable: $targetPortablePath" 'Cyan'

        if ($plan.portableExePath -and ($plan.portableExePath -ne $targetPortablePath) -and (Test-Path -LiteralPath $plan.portableExePath)) {
            Remove-SafeItem -TargetPath $plan.portableExePath
        }
        $launchExe = $targetPortablePath
    } else {
        Write-Log "  Launching downloaded installer (dev mode)..." 'Cyan'
        Start-Process -FilePath $plan.downloadedFile -Wait
    }

    if ($launchExe -and (Test-Path -LiteralPath $launchExe)) {
        $launchDir = Split-Path -Parent $launchExe
        Write-Log "  Launching new version: $launchExe" 'Green'
        if (Test-IsAdmin) {
            Start-Process -FilePath 'explorer.exe' -ArgumentList ('"' + $launchExe + '"')
            Start-Sleep -Milliseconds 2500
            if (-not (Get-Process -Name 'QACaptureTool' -ErrorAction SilentlyContinue)) {
                Start-Process -FilePath $launchExe -WorkingDirectory $launchDir
            }
        } else {
            Start-Process -FilePath $launchExe -WorkingDirectory $launchDir
        }
    } else {
        Write-Log "  WARNING: Installed executable not found for auto-launch." 'Yellow'
    }

    Remove-SafeItem -TargetPath $plan.downloadedFile
    Remove-SafeItem -TargetPath $PlanPath
    Remove-SafeItem -TargetPath (Join-Path $updaterRoot 'launch-update.cmd')

    Write-Log "Update pipeline completed successfully!" 'Green'
    Start-Sleep -Seconds 2
    exit 0
} catch {
    Write-Log "ERROR during update pipeline: $($_.Exception.Message)" 'Red'
    Write-Host ""
    Write-Host "See log at: $logPath" -ForegroundColor Yellow
    Start-Sleep -Seconds 10
    exit 1
}
`;
  }

  prepareAndLaunchUpdate({ filePath, targetFileName, keepUserConfig = true, latestVersion = '' } = {}) {
    if (!securityPolicyService.getSecurityPolicy().allowAutoUpdater) {
      return { success: false, disabledByPolicy: true, error: 'Auto-updater is disabled by Corporate SI Policy.' };
    }
    if (!filePath || !fs.existsSync(filePath)) {
      return { success: false, error: 'Downloaded update file does not exist on disk.' };
    }

    const ctx = this.detectInstallContext();
    const cfg = storageService.getConfig();
    const updaterRoot = path.join(os.tmpdir(), 'QACaptureTool-Updater');
    fs.mkdirSync(updaterRoot, { recursive: true });

    const planPath = path.join(updaterRoot, 'update-plan.json');
    const scriptPath = path.join(updaterRoot, 'apply-update.ps1');
    const launcherPath = path.join(updaterRoot, 'launch-update.cmd');

    const planData = {
      appPid: process.pid,
      installMode: ctx.installMode,
      installDir: ctx.installDir,
      portableExePath: ctx.portableExePath,
      portableDir: ctx.portableDir,
      userDataDir: ctx.userDataDir,
      outputDirectory: cfg.outputDirectory || '',
      downloadedFile: path.resolve(filePath),
      targetFileName: targetFileName || path.basename(filePath),
      keepUserConfig: keepUserConfig !== false,
      currentVersion: this.getCurrentVersion(),
      latestVersion: String(latestVersion || '').replace(/^v/i, '')
    };

    fs.writeFileSync(planPath, JSON.stringify(planData, null, 2), 'utf8');
    // UTF-8 BOM ensures Windows PowerShell 5.1 reads UTF-8 characters properly
    fs.writeFileSync(scriptPath, `\uFEFF${this.buildPowerShellUpdateScript()}`, 'utf8');

    const psFullPath = process.env.SystemRoot
      ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
      : 'powershell.exe';
    const cmdContent = `@echo off\r\n"${psFullPath}" -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}" -PlanPath "${planPath}"\r\n`;
    fs.writeFileSync(launcherPath, cmdContent, 'utf8');

    const comSpec = process.env.ComSpec || 'cmd.exe';
    const child = spawn(comSpec, ['/d', '/s', '/c', `"start "QACaptureTool Updater" "${launcherPath}""`], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      windowsVerbatimArguments: true
    });
    child.unref();

    return {
      success: true,
      scriptPath,
      planPath,
      launcherPath,
      installMode: ctx.installMode
    };
  }
}

const updateService = new UpdateService();
updateService.parseRepoSlug = parseRepoSlug;
updateService.compareVersions = compareVersions;
updateService.isTrustedDownloadUrl = isTrustedDownloadUrl;
updateService.selectReleaseAsset = selectReleaseAsset;

module.exports = updateService;
