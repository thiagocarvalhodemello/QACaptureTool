// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('miniAPI', {
  triggerAction: (action, payload) => ipcRenderer.send('mini:action', action, payload),
  onRecordingTick: (callback) => {
    ipcRenderer.on('recorder:tick', (_event, data) => callback(data));
  },
  onRecordingState: (callback) => {
    ipcRenderer.on('recorder:state', (_event, state) => callback(state));
  },
  getLanguage: () => ipcRenderer.invoke('app:getLanguage'),
  onLanguageChange: (callback) => {
    ipcRenderer.on('app:languageChanged', (_event, lang) => callback(lang));
  }
});
