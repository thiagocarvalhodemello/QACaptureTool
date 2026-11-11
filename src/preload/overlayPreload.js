const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayAPI', {
  triggerAction: (action, payload) => ipcRenderer.send('overlay:action', action, payload),
  close: () => ipcRenderer.send('overlay:close'),
  setPreset: (preset) => ipcRenderer.send('overlay:setPreset', preset),
  onRecordingState: (callback) => {
    ipcRenderer.on('recorder:state', (_event, state) => callback(state));
  }
});
