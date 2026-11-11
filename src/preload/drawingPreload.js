const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('drawingAPI', {
  close: () => ipcRenderer.send('drawing:close'),
  triggerAction: (action, payload) => ipcRenderer.send('drawing:action', action, payload)
});
