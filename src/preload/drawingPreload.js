// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('drawingAPI', {
  close: () => ipcRenderer.send('drawing:close'),
  triggerAction: (action, payload) => ipcRenderer.send('drawing:action', action, payload),
  syncState: (state) => ipcRenderer.send('drawing:syncState', state),
  clearAll: () => ipcRenderer.send('drawing:clearAll'),
  getLanguage: () => ipcRenderer.invoke('app:getLanguage'),
  onLanguageChange: (callback) => {
    ipcRenderer.on('app:languageChanged', (_event, lang) => callback(lang));
  },
  onRecorderState: (callback) => {
    ipcRenderer.on('recorder:state', (_event, state) => callback(state));
  },
  onSyncState: (callback) => {
    ipcRenderer.on('drawing:syncState', (_event, state) => callback(state));
  },
  onClearAll: (callback) => {
    ipcRenderer.on('drawing:clearAll', () => callback());
  }
});
