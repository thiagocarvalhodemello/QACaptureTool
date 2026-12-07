// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cursorAPI', {
  onEvent: (callback) => {
    ipcRenderer.on('cursor:event', (_event, data) => callback(data));
  },
  onConfig: (callback) => {
    ipcRenderer.on('cursor:config', (_event, data) => callback(data));
  },
  getScreenPoint: () => ipcRenderer.invoke('cursor:getScreenPoint')
});
