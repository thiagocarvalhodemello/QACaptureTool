// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

class MouseHookService {
  constructor() {
    this.process = null;
    this.listeners = new Set();
    this.buffer = '';
    this.isReady = false;
  }

  getExecutablePath() {
    // Executables cannot be spawned from inside app.asar. In packaged builds the
    // binary is shipped via "asarUnpack" into app.asar.unpacked.
    const toUnpacked = (p) => p.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked');
    const isPackaged = __dirname.includes('app.asar');

    const srcPath = path.join(__dirname, '../native/MouseHook.cs');
    const primaryExe = path.join(__dirname, '../../../assets/bin/MouseHook.exe');

    // Dev mode only: recompile if source is newer or exe is missing
    if (!isPackaged && fs.existsSync(srcPath)) {
      let needsCompile = !fs.existsSync(primaryExe);
      if (!needsCompile) {
        try {
          const srcStat = fs.statSync(srcPath);
          const exeStat = fs.statSync(primaryExe);
          if (srcStat.mtimeMs > exeStat.mtimeMs) {
            needsCompile = true;
          }
        } catch (_) {}
      }
      if (needsCompile) {
        try {
          const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
          if (fs.existsSync(csc)) {
            const targetDir = path.dirname(primaryExe);
            if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
            execSync(`"${csc}" /target:winexe /platform:anycpu /out:"${primaryExe}" "${srcPath}"`, { stdio: 'ignore' });
            if (fs.existsSync(primaryExe)) return primaryExe;
          }
        } catch (e) {
          this.log('Recompilation failed: ' + e.message);
        }
      }
    }

    const candidatePaths = [
      path.join(process.resourcesPath || '', 'app.asar.unpacked', 'assets', 'bin', 'MouseHook.exe'),
      path.join(process.resourcesPath || '', 'assets', 'bin', 'MouseHook.exe'),
      toUnpacked(primaryExe),
      toUnpacked(path.join(__dirname, '../../assets/bin/MouseHook.exe'))
    ];

    for (const p of candidatePaths) {
      // Never accept a path that still points inside the asar archive
      if (/app\.asar[\\/]/.test(p)) continue;
      if (fs.existsSync(p)) return p;
    }

    return null;
  }

  log(msg) {
    const line = `[${new Date().toISOString()}] ${msg}`;
    console.log('[MouseHookService] ' + msg);
    try {
      const { app } = require('electron');
      const dir = path.join(app.getPath('userData'), 'logs');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(path.join(dir, 'mousehook.log'), line + '\n');
    } catch (_) {}
  }

  addListener(fn) {
    this.listeners.add(fn);
  }

  removeListener(fn) {
    this.listeners.delete(fn);
  }

  emitEvent(event) {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('[MouseHookService] Error in listener:', err);
      }
    }
  }

  start() {
    if (this.process) return true;
    this.stopping = false;

    const exePath = this.getExecutablePath();
    if (!exePath) {
      this.log('MouseHook.exe not found (resourcesPath=' + process.resourcesPath + ', __dirname=' + __dirname + ')');
      return false;
    }

    try {
      const parentPid = process.pid.toString();
      this.process = spawn(exePath, [parentPid], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore']
      });

      this.process.stdout.on('data', (data) => {
        this.buffer += data.toString();
        const lines = this.buffer.split(/\r?\n/);
        this.buffer = lines.pop(); // keep last incomplete line

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (trimmed === 'HOOK_READY') {
            this.isReady = true;
            if (this.trackedHwnd) {
              try { this.process.stdin.write(`W:${this.trackedHwnd}\n`); } catch (_) {}
            }
            continue;
          }

          if (trimmed.startsWith('WB:')) {
            const parts = trimmed.split(':');
            if (parts.length >= 6) {
              const hwnd = parts[1];
              const left = parseInt(parts[2], 10);
              const top = parseInt(parts[3], 10);
              const right = parseInt(parts[4], 10);
              const bottom = parseInt(parts[5], 10);
              if (![left, top, right, bottom].some(isNaN)) {
                this.emitEvent({
                  type: 'windowBounds',
                  hwnd,
                  rect: {
                    x: left,
                    y: top,
                    width: Math.max(1, right - left),
                    height: Math.max(1, bottom - top)
                  }
                });
              }
            }
            continue;
          }

          if (trimmed.startsWith('C:')) {
            this.clickCount = (this.clickCount || 0) + 1;
            if (this.clickCount <= 5) this.log('Click received: ' + trimmed);
            const parts = trimmed.split(':');
            const btn = parts[1] || 'left'; // 'left', 'right', 'middle'
            const x = parts.length > 2 ? parseInt(parts[2], 10) : undefined;
            const y = parts.length > 3 ? parseInt(parts[3], 10) : undefined;
            this.emitEvent({
              type: 'click',
              button: btn,
              x: !isNaN(x) ? x : undefined,
              y: !isNaN(y) ? y : undefined
            });
          } else if (trimmed.startsWith('LOCATOR')) {
            const parts = trimmed.split(':');
            const x = parts.length > 1 ? parseInt(parts[1], 10) : undefined;
            const y = parts.length > 2 ? parseInt(parts[2], 10) : undefined;
            this.emitEvent({
              type: 'locator',
              x: !isNaN(x) ? x : undefined,
              y: !isNaN(y) ? y : undefined
            });
          } else if (trimmed.startsWith('M:')) {
            const parts = trimmed.split(':');
            const x = parseInt(parts[1], 10);
            const y = parseInt(parts[2], 10);
            if (!isNaN(x) && !isNaN(y)) {
              this.emitEvent({ type: 'move', x, y });
            }
          }
        }
      });

      this.process.on('close', (code) => {
        this.log(`Process exited with code ${code}`);
        this.process = null;
        this.isReady = false;
        // Auto-restart if it died unexpectedly while still in use
        if (!this.stopping && this.listeners.size > 0) {
          setTimeout(() => {
            if (!this.process && !this.stopping && this.listeners.size > 0) this.start();
          }, 1000);
        }
      });

      this.process.on('error', (err) => {
        this.log('Spawn error: ' + (err && err.message));
        this.process = null;
        this.isReady = false;
      });

      this.log(`Started MouseHook.exe (pid ${this.process.pid}) from ${exePath}`);
      return true;
    } catch (err) {
      this.log('Failed to start hook process: ' + (err && err.message));
      return false;
    }
  }

  trackWindow(hwnd) {
    this.trackedHwnd = hwnd ? String(hwnd) : '0';
    if (this.process && this.process.stdin && !this.process.stdin.destroyed) {
      try {
        this.process.stdin.write(`W:${this.trackedHwnd}\n`);
      } catch (_) {}
    }
  }

  stop() {
    this.stopping = true;
    if (this.process) {
      try {
        const pid = this.process.pid;
        try { this.process.stdin.end(); } catch (_) {}
        try { this.process.kill(); } catch (_) {}
        if (process.platform === 'win32' && pid) {
          try {
            execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' });
          } catch (_) {}
        }
      } catch (_) {}
      this.process = null;
      this.isReady = false;
    }
  }
}

const mouseHookService = new MouseHookService();

module.exports = mouseHookService;
