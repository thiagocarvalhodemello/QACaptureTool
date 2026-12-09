// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('qaAPI', {
  // Desktop Capture Sources & Policy
  getSources: (options) => ipcRenderer.invoke('capture:getSources', options),
  setActiveCaptureSource: (sourceId) => ipcRenderer.invoke('capture:setActiveSource', sourceId),
  getSecurityPolicy: () => ipcRenderer.invoke('policy:get'),

  // Configuration
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (newConfig) => ipcRenderer.invoke('config:save', newConfig),
  saveConfigSync: (newConfig) => ipcRenderer.sendSync('config:saveSync', newConfig),

  // QA System Telemetry
  getSystemTelemetry: () => ipcRenderer.invoke('system:telemetry'),

  // Output & Storage
  getRecordings: () => ipcRenderer.invoke('storage:getRecordings'),
  deleteRecording: (filePath) => ipcRenderer.invoke('storage:deleteRecording', filePath),
  renameRecording: (filePath, newName) => ipcRenderer.invoke('storage:renameRecording', { filePath, newName }),
  exportEvidenceZip: (filePath) => ipcRenderer.invoke('storage:exportEvidenceZip', filePath),
  openOutputFolder: () => ipcRenderer.invoke('storage:openFolder'),
  openFile: (filePath) => ipcRenderer.invoke('storage:openFile', filePath),
  showInFolder: (filePath) => ipcRenderer.invoke('storage:showInFolder', filePath),
  selectDirectory: () => ipcRenderer.invoke('storage:selectDirectory'),
  saveRecordingBuffer: (data) => ipcRenderer.invoke('storage:saveBuffer', data),
  saveScreenshotBuffer: (data) => ipcRenderer.invoke('storage:saveScreenshot', data),

  // Google Drive Cloud Integration
  gdriveGetStatus: () => ipcRenderer.invoke('gdrive:getStatus'),
  gdriveConnectWithToken: (params) => ipcRenderer.invoke('gdrive:connectWithToken', params),
  gdriveStartOAuth: (params) => ipcRenderer.invoke('gdrive:startOAuth', params),
  gdriveDisconnect: () => ipcRenderer.invoke('gdrive:disconnect'),
  gdriveUploadAndShare: (filePath, options = {}) => ipcRenderer.invoke('gdrive:uploadAndShare', { filePath, ...(options || {}) }),
  openExternalUrl: (url) => ipcRenderer.invoke('shell:openExternal', url),

  // Application Auto-Updater
  getAppUpdateInfo: () => ipcRenderer.invoke('updater:getInfo'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadAppUpdate: (params) => ipcRenderer.invoke('updater:download', params),
  cancelAppUpdateDownload: () => ipcRenderer.invoke('updater:cancelDownload'),
  installAppUpdate: (params) => ipcRenderer.invoke('updater:install', params),

  // Defect Reporting
  generateDefectReport: (data) => ipcRenderer.invoke('defect:generateReport', data),

  // Integration & Test Tools (API Tester & Database Query)
  apiExecuteRequest: (spec) => ipcRenderer.invoke('integration:apiExecute', spec),
  dbTestConnection: (profile) => ipcRenderer.invoke('integration:dbTestConnection', profile),
  dbExecuteQuery: (payload) => ipcRenderer.invoke('integration:dbExecuteQuery', payload),
  dbAnalyzeSql: (sql) => ipcRenderer.invoke('integration:dbAnalyzeSql', sql),
  getIntegrationSecurityStatus: () => ipcRenderer.invoke('integration:securityStatus'),

  // Overlays Coordination & Synchronization
  toggleSelectionOverlay: (show) => ipcRenderer.invoke('overlay:toggleSelection', show),
  setSelectionPreset: (preset) => ipcRenderer.invoke('overlay:setPreset', preset),
  getSelectionBounds: () => ipcRenderer.invoke('overlay:getBounds'),
  toggleDrawingOverlay: () => ipcRenderer.invoke('overlay:toggleDrawing'),
  closeDrawingOverlay: () => ipcRenderer.send('drawing:close'),
  broadcastTick: (data) => ipcRenderer.send('recorder:broadcastTick', data),
  broadcastState: (state) => ipcRenderer.send('recorder:broadcastState', state),
  broadcastLanguage: (lang) => ipcRenderer.send('app:setLanguage', lang),
  setProgramHiddenState: (shouldHide, options) => ipcRenderer.invoke('program:setHiddenState', shouldHide, options),
  updateCursorConfig: (config) => ipcRenderer.send('cursor:updateConfig', config),
  triggerPointerLocator: () => ipcRenderer.invoke('cursor:triggerLocator'),
  trackWindowSource: (sourceId) => ipcRenderer.send('cursor:trackWindow', sourceId),
  pauseHotkeys: () => ipcRenderer.invoke('hotkey:pause'),
  resumeHotkeys: () => ipcRenderer.invoke('hotkey:resume'),

  // Window Controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),

  // Event Listeners from Main / Hotkeys / Overlays
  onHotkeyTrigger: (callback) => {
    ipcRenderer.on('hotkey:trigger', (_event, action) => callback(action));
  },
  onOverlayAction: (callback) => {
    ipcRenderer.on('overlay:action', (_event, action, payload) => callback(action, payload));
  },
  onBoundsChange: (callback) => {
    ipcRenderer.on('overlay:boundsChange', (_event, bounds) => callback(bounds));
  },
  onLanguageChanged: (callback) => {
    ipcRenderer.on('app:languageChanged', (_event, lang) => callback(lang));
  },
  onCursorEvent: (callback) => {
    ipcRenderer.on('cursor:event', (_event, data) => callback(data));
  },
  onCursorConfig: (callback) => {
    ipcRenderer.on('cursor:config', (_event, data) => callback(data));
  },
  onWindowBounds: (callback) => {
    ipcRenderer.on('cursor:windowBounds', (_event, bounds) => callback(bounds));
  },
  onUpdateProgress: (callback) => {
    ipcRenderer.on('updater:progress', (_event, data) => callback(data));
  }
});
