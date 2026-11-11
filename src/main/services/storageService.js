const fs = require('fs');
const path = require('path');
const electron = require('electron');
const { exec } = require('child_process');
const { DEFAULT_CONFIG } = require('../config');

const app = typeof electron === 'object' && electron.app ? electron.app : null;
const shell = typeof electron === 'object' && electron.shell ? electron.shell : null;

class StorageService {
  constructor() {
    this.userDataPath = app ? app.getPath('userData') : path.join(__dirname, '../../temp');
    this.configFile = path.join(this.userDataPath, 'qacapture_config.json');
    this.historyFile = path.join(this.userDataPath, 'qacapture_history.json');
    this.config = this.loadConfig();
    this.ensureDirectory(this.config.outputDirectory);
  }

  ensureDirectory(dirPath) {
    try {
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
    } catch (err) {
      console.error('Failed to create directory:', dirPath, err);
    }
  }

  loadConfig() {
    try {
      if (fs.existsSync(this.configFile)) {
        const raw = fs.readFileSync(this.configFile, 'utf8');
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_CONFIG,
          ...parsed,
          recording: { ...DEFAULT_CONFIG.recording, ...(parsed.recording || {}) },
          qa: { ...DEFAULT_CONFIG.qa, ...(parsed.qa || {}) },
          hotkeys: { ...DEFAULT_CONFIG.hotkeys, ...(parsed.hotkeys || {}) }
        };
      }
    } catch (err) {
      console.warn('Could not read config file, using defaults:', err.message);
    }
    return { ...DEFAULT_CONFIG };
  }

  saveConfig(newConfig) {
    this.config = {
      ...this.config,
      ...newConfig,
      recording: { ...this.config.recording, ...(newConfig.recording || {}) },
      qa: { ...this.config.qa, ...(newConfig.qa || {}) },
      hotkeys: { ...this.config.hotkeys, ...(newConfig.hotkeys || {}) }
    };
    try {
      this.ensureDirectory(this.userDataPath);
      fs.writeFileSync(this.configFile, JSON.stringify(this.config, null, 2), 'utf8');
      this.ensureDirectory(this.config.outputDirectory);
      return { success: true };
    } catch (err) {
      console.error('Failed to save config:', err);
      return { success: false, error: err.message };
    }
  }

  getConfig() {
    return this.config;
  }

  getRecordings() {
    try {
      const outputDir = this.config.outputDirectory;
      if (!fs.existsSync(outputDir)) return [];

      const files = fs.readdirSync(outputDir);
      return files
        .filter(f => /\.(webm|mp4|png|jpg|json|md|vtt|srt)$/i.test(f))
        .map(f => {
          const fullPath = path.resolve(path.join(outputDir, f));
          const stat = fs.statSync(fullPath);
          return {
            filename: f,
            path: fullPath,
            size: stat.size,
            created: stat.birthtime,
            type: path.extname(f).toLowerCase().replace('.', '')
          };
        })
        .sort((a, b) => b.created - a.created);
    } catch (err) {
      console.error('Failed to list recordings:', err);
      return [];
    }
  }

  deleteRecording(filePath) {
    try {
      const cleanPath = path.resolve(path.normalize(filePath));
      if (fs.existsSync(cleanPath)) {
        fs.unlinkSync(cleanPath);
        // Clean up companion defect reports and subtitle files with same prefix
        const baseName = path.basename(cleanPath, path.extname(cleanPath));
        const dirName = path.dirname(cleanPath);
        const companionSuffixes = [
          '',
          '-Report.md',
          '-Report.json',
          '-Captions.vtt',
          '-Captions.srt'
        ];
        companionSuffixes.forEach(suf => {
          const compPath = path.join(dirName, `${baseName}${suf}`);
          if (fs.existsSync(compPath)) {
            try { fs.unlinkSync(compPath); } catch (_) {}
          }
        });
        return { success: true };
      }
      return { success: false, error: 'File does not exist' };
    } catch (err) {
      console.error('Failed to delete recording:', err);
      return { success: false, error: err.message };
    }
  }

  openOutputFolder() {
    try {
      this.ensureDirectory(this.config.outputDirectory);
      if (shell) {
        shell.openPath(this.config.outputDirectory);
      } else if (process.platform === 'win32') {
        exec(`explorer.exe "${this.config.outputDirectory}"`);
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async openFile(filePath) {
    try {
      const cleanPath = path.resolve(path.normalize(filePath));
      if (!fs.existsSync(cleanPath)) {
        console.warn('File not found for opening:', cleanPath);
        return { success: false, error: 'File not found' };
      }

      // Launches system default application for that file type
      if (shell) {
        const errMsg = await shell.openPath(cleanPath);
        if (errMsg && errMsg.length > 0) {
          if (process.platform === 'win32') {
            exec(`start "" "${cleanPath}"`);
            return { success: true };
          }
          return { success: false, error: errMsg };
        }
        return { success: true };
      } else if (process.platform === 'win32') {
        exec(`start "" "${cleanPath}"`);
        return { success: true };
      }
      return { success: true };
    } catch (err) {
      console.error('Failed to open file:', err);
      if (process.platform === 'win32') {
        try {
          exec(`start "" "${path.resolve(path.normalize(filePath))}"`);
          return { success: true };
        } catch (_) {}
      }
      return { success: false, error: err.message };
    }
  }

  showInFolder(filePath) {
    try {
      const cleanPath = path.resolve(path.normalize(filePath));
      if (!fs.existsSync(cleanPath)) {
        console.warn('File not found for showing in folder:', cleanPath);
        return { success: false, error: 'File not found' };
      }

      if (process.platform === 'win32') {
        exec(`explorer.exe /select,"${cleanPath}"`);
        return { success: true };
      } else if (shell) {
        shell.showItemInFolder(cleanPath);
        return { success: true };
      }
      return { success: true };
    } catch (err) {
      console.error('Failed to show file in folder:', err);
      return { success: false, error: err.message };
    }
  }
}

module.exports = new StorageService();
