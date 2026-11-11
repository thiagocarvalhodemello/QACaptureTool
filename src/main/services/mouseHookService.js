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
    const candidatePaths = [
      path.join(__dirname, '../../../assets/bin/MouseHook.exe'),
      path.join(__dirname, '../../assets/bin/MouseHook.exe'),
      path.join(process.resourcesPath || '', 'assets/bin/MouseHook.exe'),
      path.join(__dirname, '../native/MouseHook.exe')
    ];

    for (const p of candidatePaths) {
      if (fs.existsSync(p)) return p;
    }

    // Attempt on-the-fly compilation if source exists and csc is available
    const srcPath = path.join(__dirname, '../native/MouseHook.cs');
    const targetPath = path.join(__dirname, '../../../assets/bin/MouseHook.exe');
    if (fs.existsSync(srcPath)) {
      try {
        const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
        if (fs.existsSync(csc)) {
          const targetDir = path.dirname(targetPath);
          if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
          execSync(`"${csc}" /target:winexe /out:"${targetPath}" "${srcPath}"`, { stdio: 'ignore' });
          if (fs.existsSync(targetPath)) return targetPath;
        }
      } catch (e) {
        console.warn('[MouseHookService] Auto-compilation failed:', e.message);
      }
    }

    return null;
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

    const exePath = this.getExecutablePath();
    if (!exePath) {
      console.warn('[MouseHookService] MouseHook.exe not found and could not be compiled.');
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
            continue;
          }

          if (trimmed.startsWith('M:')) {
            const parts = trimmed.split(':');
            const x = parseInt(parts[1], 10);
            const y = parseInt(parts[2], 10);
            if (!isNaN(x) && !isNaN(y)) {
              this.emitEvent({ type: 'move', x, y });
            }
          } else if (trimmed.startsWith('C:')) {
            const parts = trimmed.split(':');
            const btn = parts[1]; // 'left', 'right', 'middle'
            const x = parseInt(parts[2], 10);
            const y = parseInt(parts[3], 10);
            if (!isNaN(x) && !isNaN(y)) {
              this.emitEvent({ type: 'click', button: btn, x, y });
            }
          } else if (trimmed.startsWith('LOCATOR:')) {
            const parts = trimmed.split(':');
            const x = parseInt(parts[1], 10);
            const y = parseInt(parts[2], 10);
            if (!isNaN(x) && !isNaN(y)) {
              this.emitEvent({ type: 'locator', x, y });
            }
          }
        }
      });

      this.process.on('close', (code) => {
        console.log(`[MouseHookService] Process exited with code ${code}`);
        this.process = null;
        this.isReady = false;
      });

      this.process.on('error', (err) => {
        console.error('[MouseHookService] Spawn error:', err);
        this.process = null;
        this.isReady = false;
      });

      return true;
    } catch (err) {
      console.error('[MouseHookService] Failed to start hook process:', err);
      return false;
    }
  }

  stop() {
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

module.exports = new MouseHookService();
