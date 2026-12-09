// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const fs = require('fs');
const path = require('path');
const electron = require('electron');
const { DEFAULT_CONFIG } = require('../config');
const secretStoreService = require('./secretStoreService');
const securityPolicyService = require('./securityPolicyService');
const zipExportService = require('./zipExportService');

const ALLOWED_OUTPUT_EXTENSIONS = new Set([
  '.webm', '.mp4', '.mov', '.avi', '.png', '.jpg', '.jpeg', '.gif', '.json', '.md', '.vtt', '.srt', '.zip'
]);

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
    const policy = securityPolicyService.getSecurityPolicy();
    const applyPolicyDefaults = (cfg) => {
      if (!policy.isCorporate) return cfg;
      return {
        ...cfg,
        recording: {
          ...cfg.recording,
          generateCaptions: false
        },
        qa: {
          ...cfg.qa,
          generateCaptions: false,
          includeMachineIdentity: false
        },
        googleDrive: {
          connected: false,
          email: '',
          accessToken: '',
          refreshToken: '',
          tokenExpiry: 0,
          clientId: '',
          clientSecret: ''
        },
        updates: {
          ...(cfg.updates || {}),
          autoCheck: false
        }
      };
    };

    try {
      if (fs.existsSync(this.configFile)) {
        const raw = fs.readFileSync(this.configFile, 'utf8');
        const parsed = JSON.parse(raw);
        const merged = {
          ...DEFAULT_CONFIG,
          ...parsed,
          recording: { ...DEFAULT_CONFIG.recording, ...(parsed.recording || {}) },
          qa: { ...DEFAULT_CONFIG.qa, ...(parsed.qa || {}) },
          hotkeys: { ...DEFAULT_CONFIG.hotkeys, ...(parsed.hotkeys || {}) },
          googleDrive: secretStoreService.revealGoogleDriveConfig({
            ...DEFAULT_CONFIG.googleDrive,
            ...(parsed.googleDrive || {})
          }),
          updates: { ...DEFAULT_CONFIG.updates, ...(parsed.updates || {}) },
          testMass: (parsed.testMass && Array.isArray(parsed.testMass.categories))
            ? parsed.testMass
            : DEFAULT_CONFIG.testMass,
          integrationTools: secretStoreService.revealIntegrationConfig({
            ...DEFAULT_CONFIG.integrationTools,
            ...(parsed.integrationTools && typeof parsed.integrationTools === 'object' ? parsed.integrationTools : {})
          })
        };
        return applyPolicyDefaults(merged);
      }
    } catch (err) {
      console.warn('Could not read config file, using defaults:', err.message);
    }

    const fresh = {
      ...DEFAULT_CONFIG,
      recording: {
        ...DEFAULT_CONFIG.recording,
        includeMicrophone: policy.defaultAudioCaptureEnabled,
        includeSystemAudio: policy.defaultAudioCaptureEnabled,
        generateCaptions: policy.defaultAudioCaptureEnabled
      },
      qa: {
        ...DEFAULT_CONFIG.qa,
        generateCaptions: policy.defaultAudioCaptureEnabled,
        includeMachineIdentity: false
      }
    };
    return applyPolicyDefaults(fresh);
  }

  saveConfig(newConfig) {
    const policy = securityPolicyService.getSecurityPolicy();
    this.config = {
      ...this.config,
      ...newConfig,
      recording: { ...this.config.recording, ...(newConfig.recording || {}) },
      qa: {
        ...this.config.qa,
        ...(newConfig.qa || {}),
        ...(policy.isCorporate ? { includeMachineIdentity: false, generateCaptions: false } : {})
      },
      hotkeys: { ...this.config.hotkeys, ...(newConfig.hotkeys || {}) },
      googleDrive: policy.allowGoogleDrive
        ? { ...this.config.googleDrive, ...(newConfig.googleDrive || {}) }
        : { ...DEFAULT_CONFIG.googleDrive },
      updates: {
        ...this.config.updates,
        ...(newConfig.updates || {}),
        ...(policy.allowAutoUpdater ? {} : { autoCheck: false })
      },
      testMass: newConfig.testMass !== undefined ? newConfig.testMass : this.config.testMass,
      integrationTools: newConfig.integrationTools !== undefined
        ? { ...DEFAULT_CONFIG.integrationTools, ...this.config.integrationTools, ...newConfig.integrationTools }
        : this.config.integrationTools
    };
    try {
      this.ensureDirectory(this.userDataPath);
      const diskConfig = {
        ...this.config,
        googleDrive: secretStoreService.protectGoogleDriveConfig(this.config.googleDrive),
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

  resolveSafeOutputPath(targetPath, { mustExist = true, checkExtension = true } = {}) {
    if (!targetPath || typeof targetPath !== 'string') {
      return { valid: false, error: 'Invalid file path.' };
    }
    try {
      this.ensureDirectory(this.config.outputDirectory);
      const baseReal = fs.existsSync(this.config.outputDirectory)
        ? fs.realpathSync(this.config.outputDirectory)
        : path.resolve(this.config.outputDirectory);

      const normalized = path.resolve(path.normalize(targetPath));
      let resolvedTarget = normalized;
      if (mustExist) {
        if (!fs.existsSync(normalized)) {
          return { valid: false, error: 'File does not exist.' };
        }
        resolvedTarget = fs.realpathSync(normalized);
      } else {
        const parentDir = path.dirname(normalized);
        const parentReal = fs.existsSync(parentDir) ? fs.realpathSync(parentDir) : parentDir;
        resolvedTarget = path.join(parentReal, path.basename(normalized));
      }

      const rel = path.relative(baseReal, resolvedTarget);
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
        return { valid: false, error: 'Access denied: path is outside the recordings output directory.' };
      }

      if (checkExtension) {
        const ext = path.extname(resolvedTarget).toLowerCase();
        if (!ALLOWED_OUTPUT_EXTENSIONS.has(ext)) {
          return { valid: false, error: `Unsupported file extension: ${ext || '(none)'}` };
        }
      }

      return { valid: true, path: resolvedTarget, baseDir: baseReal };
    } catch (err) {
      return { valid: false, error: err.message || 'Path validation failed.' };
    }
  }

  deleteRecording(filePath) {
    try {
      const check = this.resolveSafeOutputPath(filePath, { mustExist: true, checkExtension: true });
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      const cleanPath = check.path;
      fs.unlinkSync(cleanPath);

      // Clean up companion defect reports and subtitle files with same prefix
      const baseName = path.basename(cleanPath, path.extname(cleanPath));
      const dirName = path.dirname(cleanPath);
      const companionSuffixes = [
        '',
        '-Report.md',
        '-Report.json',
        '-Captions.vtt',
        '-Captions.srt',
        '-EvidencePackage.zip'
      ];
      companionSuffixes.forEach(suf => {
        const compPath = path.join(dirName, `${baseName}${suf}`);
        if (fs.existsSync(compPath)) {
          try { fs.unlinkSync(compPath); } catch (_) {}
        }
      });

      // Clean up parent session directory if empty and not the root outputDirectory
      try {
        if (dirName !== check.baseDir) {
          const remaining = fs.readdirSync(dirName);
          if (remaining.length === 0) {
            fs.rmdirSync(dirName);
          }
        }
      } catch (_) {}

      return { success: true };
    } catch (err) {
      console.error('Failed to delete recording:', err);
      return { success: false, error: err.message };
    }
  }

  renameRecording(filePath, newName) {
    try {
      const check = this.resolveSafeOutputPath(filePath, { mustExist: true, checkExtension: true });
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      const cleanPath = check.path;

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
      const candidatePath = path.join(path.dirname(cleanPath), finalName);
      const destCheck = this.resolveSafeOutputPath(candidatePath, { mustExist: false, checkExtension: true });
      if (!destCheck.valid) {
        return { success: false, error: destCheck.error };
      }
      const newPath = destCheck.path;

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

  exportEvidenceZip(filePath) {
    try {
      const check = this.resolveSafeOutputPath(filePath, { mustExist: true, checkExtension: true });
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      const cleanPath = check.path;
      const dirName = path.dirname(cleanPath);
      const baseName = path.basename(cleanPath, path.extname(cleanPath));
      const companionFiles = [
        cleanPath,
        path.join(dirName, `${baseName}-Report.md`),
        path.join(dirName, `${baseName}-Report.json`),
        path.join(dirName, `${baseName}-Captions.vtt`),
        path.join(dirName, `${baseName}-Captions.srt`)
      ].filter((p) => fs.existsSync(p));

      const zipDest = path.join(dirName, `${baseName}-EvidencePackage.zip`);
      const destCheck = this.resolveSafeOutputPath(zipDest, { mustExist: false, checkExtension: true });
      if (!destCheck.valid) {
        return { success: false, error: destCheck.error };
      }

      const res = zipExportService.createEvidenceZip(companionFiles, destCheck.path);
      if (res.success && shell) {
        try { shell.showItemInFolder(destCheck.path); } catch (_) {}
      }
      return res;
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async openOutputFolder() {
    try {
      this.ensureDirectory(this.config.outputDirectory);
      if (!shell) {
        return { success: false, error: 'Electron shell is unavailable.' };
      }
      const errMsg = await shell.openPath(path.resolve(this.config.outputDirectory));
      if (errMsg && errMsg.length > 0) {
        return { success: false, error: errMsg };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async openFile(filePath) {
    try {
      const check = this.resolveSafeOutputPath(filePath, { mustExist: true, checkExtension: true });
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      if (!shell) {
        return { success: false, error: 'Electron shell is unavailable.' };
      }
      const errMsg = await shell.openPath(check.path);
      if (errMsg && errMsg.length > 0) {
        return { success: false, error: errMsg };
      }
      return { success: true };
    } catch (err) {
      console.error('Failed to open file:', err);
      return { success: false, error: err.message };
    }
  }

  showInFolder(filePath) {
    try {
      const check = this.resolveSafeOutputPath(filePath, { mustExist: true, checkExtension: true });
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      if (!shell) {
        return { success: false, error: 'Electron shell is unavailable.' };
      }
      shell.showItemInFolder(check.path);
      return { success: true };
    } catch (err) {
      console.error('Failed to show file in folder:', err);
      return { success: false, error: err.message };
    }
  }
}

module.exports = new StorageService();
