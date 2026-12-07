// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayAPI', {
  triggerAction: (action, payload) => ipcRenderer.send('overlay:action', action, payload),
  close: () => ipcRenderer.send('overlay:close'),
  minimize: () => ipcRenderer.send('overlay:minimize'),
  maximize: () => ipcRenderer.send('overlay:maximize'),
  setPreset: (preset) => ipcRenderer.send('overlay:setPreset', preset),
  setBounds: (bounds) => ipcRenderer.send('overlay:setBounds', bounds),
  setIgnoreMouseEvents: (ignore, options) => ipcRenderer.send('overlay:setIgnoreMouseEvents', { ignore, options }),
  onRecordingState: (callback) => {
    ipcRenderer.on('recorder:state', (_event, state) => callback(state));
  },
  onRecordingTick: (callback) => {
    ipcRenderer.on('recorder:tick', (_event, data) => callback(data));
  },
  getLanguage: () => ipcRenderer.invoke('app:getLanguage'),
  onLanguageChange: (callback) => {
    ipcRenderer.on('app:languageChanged', (_event, lang) => callback(lang));
  }
});
