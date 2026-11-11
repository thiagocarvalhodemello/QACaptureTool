const { app, BrowserWindow, ipcMain, desktopCapturer, dialog, screen, session } = require('electron');
const path = require('path');
const fs = require('fs');

const { createMainWindow, getMainWindow } = require('./windows/mainWindow');
const {
  createSelectionOverlay,
  getSelectionOverlay,
  closeSelectionOverlay,
  minimizeSelectionOverlay,
  toggleMaximizeSelectionOverlay
} = require('./windows/selectionOverlay');
const { createDrawingOverlay, getDrawingOverlay, closeDrawingOverlay } = require('./windows/drawingOverlay');
const { createMiniController, getMiniController, closeMiniController } = require('./windows/miniControllerWindow');
const {
  createCursorOverlay,
  getCursorOverlay,
  closeCursorOverlay,
  updateCursorConfig,
  syncCursorOverlayState
} = require('./windows/cursorOverlay');
const storageService = require('./services/storageService');
const systemInfoService = require('./services/systemInfoService');
const defectReportService = require('./services/defectReportService');
const hotkeyManager = require('./services/hotkeyManager');

// Optimize performance and ensure buttery fluidity during background recording
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

// Enforce single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const mainWin = getMainWindow();
    if (mainWin) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.focus();
    }
  });
}

app.whenReady().then(() => {
  if (session && session.defaultSession) {
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      callback(true);
    });

    if (session.defaultSession.setDisplayMediaRequestHandler) {
      session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
        desktopCapturer.getSources({ types: ['screen', 'window'] }).then((sources) => {
          callback({ video: sources[0], audio: 'loopback' });
        });
      });
    }
  }

  const mainWindow = createMainWindow();
  const config = storageService.getConfig();

  // Register Global Hotkeys
  hotkeyManager.registerHotkeys(mainWindow, config.hotkeys, {
    onRecordStop: () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hotkey:trigger', 'recordStop');
      }
    },
    onPauseResume: () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hotkey:trigger', 'pauseResume');
      }
    },
    onScreenshot: () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hotkey:trigger', 'screenshot');
      }
    },
    onToggleDrawing: () => {
      createDrawingOverlay();
    }
  });

  // Initialize cursor overlay based on saved preferences
  syncCursorOverlayState(config.recording || {});

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

function terminateAllProcesses() {
  try { mouseHookService.stop(); } catch (_) {}
  try { closeCursorOverlay(); } catch (_) {}
  try { closeSelectionOverlay(); } catch (_) {}
  try { closeMiniController(); } catch (_) {}
  try { closeDrawingOverlay(); } catch (_) {}
  try { hotkeyManager.unregisterAll(); } catch (_) {}
}

app.on('before-quit', () => {
  terminateAllProcesses();
});

app.on('will-quit', () => {
  terminateAllProcesses();
});

app.on('window-all-closed', () => {
  terminateAllProcesses();
  app.quit();
});

// IPC: Cursor Effects & Overlay
ipcMain.on('cursor:updateConfig', (_event, cfg) => {
  updateCursorConfig(cfg);
});

ipcMain.handle('cursor:getScreenPoint', () => {
  return screen.getCursorScreenPoint();
});

// IPC: Desktop Sources
ipcMain.handle('capture:getSources', async (_event, options) => {
  try {
    const sources = await desktopCapturer.getSources({
      types: options?.types || ['screen', 'window'],
      thumbnailSize: options?.thumbnailSize || { width: 320, height: 180 },
      fetchWindowIcons: true
    });
    return sources.map(s => ({
      id: s.id,
      name: s.name,
      thumbnail: s.thumbnail.toDataURL(),
      appIcon: s.appIcon ? s.appIcon.toDataURL() : null,
      display_id: s.display_id
    }));
  } catch (err) {
    console.error('desktopCapturer error:', err);
    return [];
  }
});

// IPC: Configurations
ipcMain.handle('config:get', () => storageService.getConfig());
ipcMain.handle('config:save', (_event, newConfig) => {
  const res = storageService.saveConfig(newConfig);
  if (newConfig.recording) {
    syncCursorOverlayState(newConfig.recording);
  }
  if (newConfig.hotkeys) {
    const mainWin = getMainWindow();
    hotkeyManager.registerHotkeys(mainWin, newConfig.hotkeys, {
      onRecordStop: () => mainWin?.webContents.send('hotkey:trigger', 'recordStop'),
      onPauseResume: () => mainWin?.webContents.send('hotkey:trigger', 'pauseResume'),
      onScreenshot: () => mainWin?.webContents.send('hotkey:trigger', 'screenshot'),
      onToggleDrawing: () => createDrawingOverlay()
    });
  }
  return res;
});

// IPC: Directory Picker
ipcMain.handle('storage:selectDirectory', async () => {
  const result = await dialog.showOpenDialog(getMainWindow(), {
    properties: ['openDirectory', 'createDirectory']
  });
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// IPC: Telemetry
ipcMain.handle('system:telemetry', () => systemInfoService.getSystemTelemetry());

// IPC: Storage & Files
ipcMain.handle('storage:getRecordings', () => storageService.getRecordings());
ipcMain.handle('storage:deleteRecording', (_event, filePath) => storageService.deleteRecording(filePath));
ipcMain.handle('storage:openFolder', () => storageService.openOutputFolder());
ipcMain.handle('storage:openFile', async (_event, filePath) => await storageService.openFile(filePath));
ipcMain.handle('storage:showInFolder', (_event, filePath) => storageService.showInFolder(filePath));

ipcMain.handle('storage:saveBuffer', async (_event, { arrayBuffer, extension = 'webm', defectData = {} }) => {
  try {
    const config = storageService.getConfig();
    const now = new Date();
    const title = (defectData && defectData.title && defectData.title.trim()) || 'Recording';
    const session = storageService.createSessionFolder(title, now);
    const filename = `${session.folderName}.${extension}`;
    const fullPath = path.join(session.folderPath, filename);

    const buffer = Buffer.from(arrayBuffer);
    fs.writeFileSync(fullPath, buffer);
    console.log(`Saved recording: ${fullPath} (${buffer.length} bytes, format: ${extension})`);

    let reportResult = null;
    if (config.qa.autoGenerateBugReport) {
      reportResult = defectReportService.generateReport(fullPath, defectData);
    }

    return {
      success: true,
      filePath: fullPath,
      folderPath: session.folderPath,
      folderName: session.folderName,
      filename,
      report: reportResult
    };
  } catch (err) {
    console.error('Failed to save recording buffer:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('storage:saveScreenshot', async (_event, { dataUrl, defectData = {} }) => {
  try {
    const config = storageService.getConfig();
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
    const now = new Date();
    const title = (defectData && defectData.title && defectData.title.trim()) || 'Screenshot';
    const session = storageService.createSessionFolder(title, now, 'Screenshot');
    const filename = `${session.folderName}.png`;
    const fullPath = path.join(session.folderPath, filename);

    fs.writeFileSync(fullPath, Buffer.from(base64Data, 'base64'));
    console.log(`Saved screenshot: ${fullPath} (${base64Data.length} chars)`);

    let reportResult = null;
    if (config.qa.autoGenerateBugReport) {
      reportResult = defectReportService.generateReport(fullPath, defectData);
    }

    return {
      success: true,
      filePath: fullPath,
      folderPath: session.folderPath,
      folderName: session.folderName,
      filename,
      report: reportResult
    };
  } catch (err) {
    console.error('Failed to save screenshot:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('defect:generateReport', (_event, { mediaFilePath, defectData }) => {
  return defectReportService.generateReport(mediaFilePath, defectData);
});

// IPC: Language Management across Windows
ipcMain.handle('app:getLanguage', () => {
  const config = storageService.getConfig();
  return config.language || 'en';
});

ipcMain.on('app:setLanguage', (_event, lang) => {
  const config = storageService.getConfig();
  config.language = lang;
  storageService.saveConfig(config);

  const windows = [getMainWindow(), getSelectionOverlay(), getMiniController(), getDrawingOverlay()];
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('app:languageChanged', lang);
    }
  });
});

// IPC: Selection Overlay Management
ipcMain.handle('overlay:toggleSelection', (_event, show) => {
  const mainWin = getMainWindow();
  if (show) {
    const selWin = createSelectionOverlay(null, (bounds) => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('overlay:boundsChange', bounds);
      }
    });
    const currentLang = storageService.getConfig().language || 'en';
    if (selWin.webContents.isLoading()) {
      selWin.webContents.once('did-finish-load', () => {
        if (!selWin.isDestroyed()) selWin.webContents.send('app:languageChanged', currentLang);
      });
    } else {
      selWin.webContents.send('app:languageChanged', currentLang);
    }
    return { visible: true };
  } else {
    closeSelectionOverlay();
    return { visible: false };
  }
});

ipcMain.on('overlay:minimize', () => {
  minimizeSelectionOverlay();
});

ipcMain.on('overlay:maximize', () => {
  toggleMaximizeSelectionOverlay();
});

ipcMain.on('overlay:setBounds', (_event, bounds) => {
  const selWin = getSelectionOverlay();
  if (!selWin || selWin.isDestroyed()) return;
  const cur = selWin.getBounds();
  selWin.setBounds({
    x: bounds.x !== undefined ? bounds.x : cur.x,
    y: bounds.y !== undefined ? bounds.y : cur.y,
    width: bounds.width !== undefined ? bounds.width : cur.width,
    height: bounds.height !== undefined ? bounds.height : cur.height
  });
});

ipcMain.handle('overlay:toggleDrawing', () => {
  const drawWin = createDrawingOverlay();
  if (drawWin) {
    const currentLang = storageService.getConfig().language || 'en';
    if (drawWin.webContents.isLoading()) {
      drawWin.webContents.once('did-finish-load', () => {
        if (!drawWin.isDestroyed()) drawWin.webContents.send('app:languageChanged', currentLang);
      });
    } else {
      drawWin.webContents.send('app:languageChanged', currentLang);
    }
  }
  return { visible: !!drawWin };
});

// IPC: Selection Overlay hollow mouse events
ipcMain.on('overlay:setIgnoreMouseEvents', (_event, { ignore, options }) => {
  const selWin = getSelectionOverlay();
  if (selWin && !selWin.isDestroyed()) {
    selWin.setIgnoreMouseEvents(ignore, options || {});
  }
});

// Synchronize recording state & live timer to selection overlay and mini controller
ipcMain.on('recorder:broadcastTick', (_event, data) => {
  const selWin = getSelectionOverlay();
  if (selWin && !selWin.isDestroyed()) {
    selWin.webContents.send('recorder:tick', data);
  }
  const miniWin = getMiniController();
  if (miniWin && !miniWin.isDestroyed()) {
    miniWin.webContents.send('recorder:tick', data);
  }
});

ipcMain.on('recorder:broadcastState', (_event, state) => {
  const selWin = getSelectionOverlay();
  if (selWin && !selWin.isDestroyed()) {
    selWin.webContents.send('recorder:state', state);
  }
  const miniWin = getMiniController();
  if (miniWin && !miniWin.isDestroyed()) {
    miniWin.webContents.send('recorder:state', state);
  }
});

// Selection Overlay triggers
ipcMain.on('overlay:action', (_event, action, payload) => {
  const mainWin = getMainWindow();
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('overlay:action', action, payload);
  }
});

ipcMain.on('overlay:close', () => {
  closeSelectionOverlay();
  const mainWin = getMainWindow();
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('overlay:action', 'overlayClosed');
  }
});

ipcMain.on('overlay:setPreset', (_event, preset) => {
  const selWin = getSelectionOverlay();
  if (!selWin) return;

  const currentBounds = selWin.getBounds();
  let targetW = 1280;
  let targetH = 720;

  if (preset === '1080p') { targetW = 1920; targetH = 1080; }
  else if (preset === '720p') { targetW = 1280; targetH = 720; }
  else if (preset === '480p') { targetW = 854; targetH = 480; }
  else if (preset === 'square') { targetW = 800; targetH = 800; }

  selWin.setBounds({
    x: currentBounds.x,
    y: currentBounds.y,
    width: targetW,
    height: targetH + 38
  });
});

// Drawing Overlay controls
ipcMain.on('drawing:close', () => {
  closeDrawingOverlay();
});

ipcMain.on('drawing:action', (_event, action, payload) => {
  const mainWin = getMainWindow();
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('overlay:action', action, payload);
  }
});

// Mini Controller Window Actions ('Hide program during recording')
ipcMain.handle('program:setHiddenState', (_event, shouldHide) => {
  const mainWin = getMainWindow();
  if (shouldHide) {
    const miniWin = createMiniController();
    if (miniWin) {
      const currentLang = storageService.getConfig().language || 'en';
      if (miniWin.webContents.isLoading()) {
        miniWin.webContents.once('did-finish-load', () => {
          if (!miniWin.isDestroyed()) miniWin.webContents.send('app:languageChanged', currentLang);
        });
      } else {
        miniWin.webContents.send('app:languageChanged', currentLang);
      }
    }
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.hide();
    }
  } else {
    closeMiniController();
    if (mainWin && !mainWin.isDestroyed()) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.show();
      mainWin.focus();
    }
  }
});

ipcMain.on('mini:action', (_event, action, payload) => {
  const mainWin = getMainWindow();
  if (action === 'restore') {
    closeMiniController();
    if (mainWin && !mainWin.isDestroyed()) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.show();
      mainWin.focus();
    }
  } else if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('overlay:action', action, payload);
  }
});

// Main Window Controls
ipcMain.handle('window:minimize', () => getMainWindow()?.minimize());
ipcMain.handle('window:maximize', () => {
  const win = getMainWindow();
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.handle('window:close', () => {
  app.quit();
});
