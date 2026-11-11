const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('qaAPI', {
  // Desktop Capture Sources
  getSources: (options) => ipcRenderer.invoke('capture:getSources', options),

  // Configuration
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (newConfig) => ipcRenderer.invoke('config:save', newConfig),

  // QA System Telemetry
  getSystemTelemetry: () => ipcRenderer.invoke('system:telemetry'),

  // Output & Storage
  getRecordings: () => ipcRenderer.invoke('storage:getRecordings'),
  deleteRecording: (filePath) => ipcRenderer.invoke('storage:deleteRecording', filePath),
  openOutputFolder: () => ipcRenderer.invoke('storage:openFolder'),
  openFile: (filePath) => ipcRenderer.invoke('storage:openFile', filePath),
  showInFolder: (filePath) => ipcRenderer.invoke('storage:showInFolder', filePath),
  selectDirectory: () => ipcRenderer.invoke('storage:selectDirectory'),
  saveRecordingBuffer: (data) => ipcRenderer.invoke('storage:saveBuffer', data),
  saveScreenshotBuffer: (data) => ipcRenderer.invoke('storage:saveScreenshot', data),

  // Defect Reporting
  generateDefectReport: (data) => ipcRenderer.invoke('defect:generateReport', data),

  // Overlays Coordination & Synchronization
  toggleSelectionOverlay: (show) => ipcRenderer.invoke('overlay:toggleSelection', show),
  setSelectionPreset: (preset) => ipcRenderer.invoke('overlay:setPreset', preset),
  toggleDrawingOverlay: () => ipcRenderer.invoke('overlay:toggleDrawing'),
  broadcastTick: (data) => ipcRenderer.send('recorder:broadcastTick', data),
  broadcastState: (state) => ipcRenderer.send('recorder:broadcastState', state),
  broadcastLanguage: (lang) => ipcRenderer.send('app:setLanguage', lang),
  setProgramHiddenState: (shouldHide) => ipcRenderer.invoke('program:setHiddenState', shouldHide),
  updateCursorConfig: (config) => ipcRenderer.send('cursor:updateConfig', config),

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
  }
});
