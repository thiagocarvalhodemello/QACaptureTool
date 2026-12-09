// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const fs = require('fs');
const path = require('path');
const electron = require('electron');
const { exec } = require('child_process');
const { DEFAULT_CONFIG } = require('../config');
const secretStoreService = require('./secretStoreService');

const app = typeof electron === 'object' && electron.app ? electron.app : null;
const shell = typeof electron === 'object' && electron.shell ? electron.shell : null;

if (app) {
  try {
    app.setName('QACaptureTool');
    const appData = app.getPath('appData');
    app.setPath('userData', path.join(appData, 'QACaptureTool'));
  } catch (_) {}
}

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

  sanitizeFileName(str, fallback = 'Recording') {
    if (!str || typeof str !== 'string') return fallback;
    // Replace characters invalid in Windows paths: < > : " / \ | ? * and control chars
    let clean = str.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
    // Collapse whitespace and multiple underscores
    clean = clean.replace(/[\s_]+/g, '_').replace(/^[._]+|[._]+$/g, '');
    if (!clean) clean = fallback;
    return clean.slice(0, 60);
  }

  createSessionFolder(title, date = new Date(), prefix = '') {
    const outputDir = this.config.outputDirectory;
    this.ensureDirectory(outputDir);
    const cleanTitle = this.sanitizeFileName(title, prefix ? `${prefix}_Recording` : 'Recording');
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const timeStr = `${String(date.getHours()).padStart(2, '0')}-${String(date.getMinutes()).padStart(2, '0')}-${String(date.getSeconds()).padStart(2, '0')}`;
    const folderName = `${cleanTitle}_${dateStr}_${timeStr}`;
    const folderPath = path.join(outputDir, folderName);
    this.ensureDirectory(folderPath);
    return { folderName, folderPath, cleanTitle, dateStr, timeStr };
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
          hotkeys: { ...DEFAULT_CONFIG.hotkeys, ...(parsed.hotkeys || {}) },
          googleDrive: { ...DEFAULT_CONFIG.googleDrive, ...(parsed.googleDrive || {}) },
          updates: { ...DEFAULT_CONFIG.updates, ...(parsed.updates || {}) },
          testMass: (parsed.testMass && Array.isArray(parsed.testMass.categories))
            ? parsed.testMass
            : DEFAULT_CONFIG.testMass,
          integrationTools: secretStoreService.revealIntegrationConfig({
            ...DEFAULT_CONFIG.integrationTools,
            ...(parsed.integrationTools && typeof parsed.integrationTools === 'object' ? parsed.integrationTools : {})
          })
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
      hotkeys: { ...this.config.hotkeys, ...(newConfig.hotkeys || {}) },
      googleDrive: { ...this.config.googleDrive, ...(newConfig.googleDrive || {}) },
      updates: { ...this.config.updates, ...(newConfig.updates || {}) },
      testMass: newConfig.testMass !== undefined ? newConfig.testMass : this.config.testMass,
      integrationTools: newConfig.integrationTools !== undefined
        ? { ...DEFAULT_CONFIG.integrationTools, ...this.config.integrationTools, ...newConfig.integrationTools }
        : this.config.integrationTools
    };
    try {
      this.ensureDirectory(this.userDataPath);
      const diskConfig = {
        ...this.config,
        integrationTools: secretStoreService.protectIntegrationConfig(this.config.integrationTools)
      };
      fs.writeFileSync(this.configFile, JSON.stringify(diskConfig, null, 2), 'utf8');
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

      const allFiles = [];
      const entries = fs.readdirSync(outputDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullEntryPath = path.join(outputDir, entry.name);
        if (entry.isDirectory()) {
          // Scan subfolder for recording files
          try {
            const subEntries = fs.readdirSync(fullEntryPath, { withFileTypes: true });
            for (const sub of subEntries) {
              if (sub.isFile() && /\.(webm|mp4|png|jpg|json|md|vtt|srt)$/i.test(sub.name)) {
                const subFullPath = path.resolve(path.join(fullEntryPath, sub.name));
                const stat = fs.statSync(subFullPath);
                allFiles.push({
                  filename: sub.name,
                  folder: entry.name,
                  path: subFullPath,
                  size: stat.size,
                  created: stat.birthtime,
                  type: path.extname(sub.name).toLowerCase().replace('.', '')
                });
              }
            }
          } catch (_) {}
        } else if (entry.isFile() && /\.(webm|mp4|png|jpg|json|md|vtt|srt)$/i.test(entry.name)) {
          const stat = fs.statSync(fullEntryPath);
          allFiles.push({
            filename: entry.name,
            folder: '',
            path: path.resolve(fullEntryPath),
            size: stat.size,
            created: stat.birthtime,
            type: path.extname(entry.name).toLowerCase().replace('.', '')
          });
        }
      }

      return allFiles.sort((a, b) => b.created - a.created);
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

        // Clean up parent session directory if empty and not the root outputDirectory
        try {
          const resolvedOutputDir = path.resolve(this.config.outputDirectory);
          if (dirName !== resolvedOutputDir) {
            const remaining = fs.readdirSync(dirName);
            if (remaining.length === 0) {
              fs.rmdirSync(dirName);
            }
          }
        } catch (_) {}

        return { success: true };
      }
      return { success: false, error: 'File does not exist' };
    } catch (err) {
      console.error('Failed to delete recording:', err);
      return { success: false, error: err.message };
    }
  }

  renameRecording(filePath, newName) {
    try {
      const cleanPath = path.resolve(path.normalize(filePath));
      if (!fs.existsSync(cleanPath)) {
        return { success: false, error: 'File does not exist.' };
      }

      if (typeof newName !== 'string') {
        return { success: false, error: 'Invalid file name.' };
      }

      const ext = path.extname(cleanPath);
      let base = newName
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
        .replace(/[. ]+$/g, '')
        .trim();

      if (ext && base.toLowerCase().endsWith(ext.toLowerCase())) {
        base = base.slice(0, -ext.length).replace(/[. ]+$/g, '').trim();
      }

      if (!base) {
        return { success: false, error: 'Please enter a valid file name.' };
      }

      const finalName = `${base}${ext}`;
      const newPath = path.join(path.dirname(cleanPath), finalName);

      if (newPath === cleanPath) {
        return { success: true, newPath, newFilename: finalName };
      }

      if (fs.existsSync(newPath) && newPath.toLowerCase() !== cleanPath.toLowerCase()) {
        return { success: false, error: 'A file with this name already exists.' };
      }

      fs.renameSync(cleanPath, newPath);
      return { success: true, newPath, newFilename: finalName };
    } catch (err) {
      console.error('Failed to rename recording:', err);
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
