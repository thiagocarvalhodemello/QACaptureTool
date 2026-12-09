// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { app, BrowserWindow, ipcMain, desktopCapturer, dialog, screen, session, Tray, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// Enforce consistent application identity and userData directory path across dev and packaged modes
if (app) {
  try {
    app.setName('QACaptureTool');
    const appData = app.getPath('appData');
    app.setPath('userData', path.join(appData, 'QACaptureTool'));
  } catch (_) {}
}

const { createMainWindow, getMainWindow } = require('./windows/mainWindow');
const {
  createSelectionOverlay,
  getSelectionOverlay,
  getSelectionTargetArea,
  emitBounds,
  closeSelectionOverlay,
  minimizeSelectionOverlay,
  toggleMaximizeSelectionOverlay
} = require('./windows/selectionOverlay');
const {
  createDrawingOverlay,
  getDrawingOverlay,
  closeDrawingOverlay,
  setDrawingOverlayRecordingActive,
  broadcastToDrawingOverlays,
  syncDrawingState,
  clearAllDrawingOverlays
} = require('./windows/drawingOverlay');
const {
  createMiniController,
  getMiniController,
  closeMiniController,
  setMiniControllerRecordingActive
} = require('./windows/miniControllerWindow');
const {
  createCursorOverlay,
  getCursorOverlay,
  closeCursorOverlay,
  updateCursorConfig,
  syncCursorOverlayState,
  setMainWindowRef,
  setTrackedWindowSource
} = require('./windows/cursorOverlay');
const storageService = require('./services/storageService');
const systemInfoService = require('./services/systemInfoService');
const defectReportService = require('./services/defectReportService');
const hotkeyManager = require('./services/hotkeyManager');
const googleDriveService = require('./services/googleDriveService');
const mouseHookService = require('./services/mouseHookService');
const updateService = require('./services/updateService');
const apiTesterService = require('./services/apiTesterService');
const databaseService = require('./services/databaseService');
const secretStoreService = require('./services/secretStoreService');
const securityPolicyService = require('./services/securityPolicyService');

const ALLOWED_RENDERER_PERMISSIONS = new Set([
  'media',
  'display-capture',
  'audioCapture',
  'clipboard-sanitized-write'
]);

let activeCaptureSourceId = null;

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
  try {
    Menu.setApplicationMenu(null);
  } catch (_) {}

  if (session && session.defaultSession) {
    const isLocalRenderer = (webContents, detailsOrOrigin) => {
      try {
        const rawUrl = (detailsOrOrigin && typeof detailsOrOrigin === 'object' && detailsOrOrigin.requestingUrl)
          ? detailsOrOrigin.requestingUrl
          : (typeof detailsOrOrigin === 'string' ? detailsOrOrigin : (webContents ? webContents.getURL() : ''));
        return !rawUrl || rawUrl.startsWith('file://');
      } catch (_) {
        return false;
      }
    };

    if (typeof session.defaultSession.setPermissionCheckHandler === 'function') {
      session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
        return ALLOWED_RENDERER_PERMISSIONS.has(permission) && isLocalRenderer(webContents, requestingOrigin);
      });
    }

    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
      const allowed = ALLOWED_RENDERER_PERMISSIONS.has(permission) && isLocalRenderer(webContents, details);
      callback(allowed);
    });

    if (session.defaultSession.setDisplayMediaRequestHandler) {
      session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
        desktopCapturer.getSources({ types: ['screen', 'window'] }).then((sources) => {
          if (!sources || sources.length === 0) {
            callback({});
            return;
          }
          const chosen = (activeCaptureSourceId && sources.find((s) => s.id === activeCaptureSourceId)) || sources[0];
          const recCfg = storageService.getConfig().recording || {};
          const payload = { video: chosen };
          if (recCfg.includeSystemAudio === true) {
            payload.audio = 'loopback';
          }
          callback(payload);
        }).catch(() => callback({}));
      });
    }
  }

  const mainWindow = createMainWindow();
  setMainWindowRef(mainWindow);
  const config = storageService.getConfig();

  // Register Global Hotkeys
  registerAppHotkeys(config.hotkeys);

  // Initialize cursor overlay based on saved preferences
  syncCursorOverlayState(config.recording || {});

  createSystemTray(mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

let appTray = null;

function createSystemTray(mainWindow) {
  if (appTray) return;
  const iconPath = process.platform === 'win32'
    ? path.join(__dirname, '../../assets/icons/icon.ico')
    : path.join(__dirname, '../../assets/icons/icon.png');

  if (!fs.existsSync(iconPath)) return;

  try {
    appTray = new Tray(iconPath);
    appTray.setToolTip('QACaptureTool - Defect & Screen Studio');

    const updateTrayMenu = () => {
      const contextMenu = Menu.buildFromTemplate([
        {
          label: 'Open QACaptureTool',
          click: () => {
            const mainWin = getMainWindow();
            if (mainWin && !mainWin.isDestroyed()) {
              if (mainWin.isMinimized()) mainWin.restore();
              mainWin.show();
              mainWin.focus();
            }
          }
        },
        {
          label: 'Toggle Record (F12)',
          click: () => {
            const mainWin = getMainWindow();
            if (mainWin && !mainWin.isDestroyed()) {
              mainWin.webContents.send('hotkey:trigger', 'recordStop');
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          click: () => {
            app.quit();
          }
        }
      ]);
      appTray.setContextMenu(contextMenu);
    };

    updateTrayMenu();

    appTray.on('click', () => {
      const mainWin = getMainWindow();
      if (mainWin && !mainWin.isDestroyed()) {
        if (mainWin.isMinimized()) mainWin.restore();
        mainWin.show();
        mainWin.focus();
      }
    });

    appTray.on('double-click', () => {
      const mainWin = getMainWindow();
      if (mainWin && !mainWin.isDestroyed()) {
        if (mainWin.isMinimized()) mainWin.restore();
        mainWin.show();
        mainWin.focus();
      }
    });
  } catch (err) {
    console.warn('Failed to initialize system tray:', err);
  }
}

function terminateAllProcesses() {
  try { if (appTray) { appTray.destroy(); appTray = null; } } catch (_) {}
  try { mouseHookService.stop(); } catch (_) {}
  try { closeCursorOverlay(); } catch (_) {}
  try { closeSelectionOverlay(); } catch (_) {}
  try { closeMiniController(); } catch (_) {}
  try { closeDrawingOverlay(); } catch (_) {}
  try { hotkeyManager.unregisterAll(); } catch (_) {}
}

function forceQuitForUpdate() {
  try {
    storageService.saveConfig(storageService.getConfig());
  } catch (_) {}
  terminateAllProcesses();
  try {
    BrowserWindow.getAllWindows().forEach((win) => {
      if (win && !win.isDestroyed()) {
        try { win.removeAllListeners('close'); } catch (_) {}
        try { win.destroy(); } catch (_) {}
      }
    });
  } catch (_) {}
  try { app.releaseSingleInstanceLock(); } catch (_) {}
  setTimeout(() => {
    try { app.exit(0); } catch (_) { process.exit(0); }
  }, 50);
}

app.on('before-quit', () => {
  terminateAllProcesses();
});

app.on('will-quit', () => {
  terminateAllProcesses();
});

app.on('window-all-closed', () => {
  terminateAllProcesses();
  try {
    BrowserWindow.getAllWindows().forEach((win) => {
      if (win && !win.isDestroyed()) {
        try { win.removeAllListeners('close'); } catch (_) {}
        try { win.destroy(); } catch (_) {}
      }
    });
  } catch (_) {}
  app.quit();
});

function triggerPointerLocator() {
  const pt = screen.getCursorScreenPoint();
  let cursorWin = getCursorOverlay(pt);
  if (!cursorWin || cursorWin.isDestroyed()) {
    createCursorOverlay();
    cursorWin = getCursorOverlay(pt);
  } else if (!cursorWin.isVisible()) {
    cursorWin.showInactive();
  }
  if (cursorWin && !cursorWin.isDestroyed()) {
    const bounds = cursorWin.getBounds();
    cursorWin.webContents.send('cursor:event', {
      type: 'locator',
      x: pt.x,
      y: pt.y,
      canvasX: pt.x - bounds.x,
      canvasY: pt.y - bounds.y
    });
  }
}

// IPC: Cursor Effects & Overlay
ipcMain.on('cursor:updateConfig', (_event, cfg) => {
  updateCursorConfig(cfg);
});

ipcMain.on('cursor:trackWindow', (_event, sourceId) => {
  setTrackedWindowSource(sourceId);
});

ipcMain.handle('cursor:triggerLocator', () => {
  triggerPointerLocator();
  return { success: true };
});

ipcMain.handle('cursor:getScreenPoint', () => {
  return screen.getCursorScreenPoint();
});

// IPC: Desktop Sources
ipcMain.handle('capture:setActiveSource', (_event, sourceId) => {
  activeCaptureSourceId = typeof sourceId === 'string' && sourceId.trim() ? sourceId.trim() : null;
  return { success: true, activeCaptureSourceId };
});

ipcMain.handle('capture:getSources', async (_event, options) => {
  try {
    const sources = await desktopCapturer.getSources({
      types: options?.types || ['screen', 'window'],
      thumbnailSize: options?.thumbnailSize || { width: 320, height: 180 },
      fetchWindowIcons: true
    });
    const allDisplays = screen.getAllDisplays();
    let screenCounter = 0;
    return sources.map(s => {
      let displayId = s.display_id;
      if (s.id && s.id.startsWith('screen:') && !displayId) {
        const parts = s.id.split(':');
        const sIdx = parts.length > 1 ? parseInt(parts[1], 10) : screenCounter;
        if (!isNaN(sIdx) && allDisplays[sIdx]) {
          displayId = String(allDisplays[sIdx].id);
        } else if (allDisplays[screenCounter]) {
          displayId = String(allDisplays[screenCounter].id);
        }
        screenCounter++;
      }
      return {
        id: s.id,
        name: s.name,
        thumbnail: s.thumbnail.toDataURL(),
        appIcon: s.appIcon ? s.appIcon.toDataURL() : null,
        display_id: displayId || ''
      };
    });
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
  if (newConfig.language) {
    const windows = [getSelectionOverlay(), getMiniController()];
    windows.forEach(win => {
      if (win && !win.isDestroyed()) {
        win.webContents.send('app:languageChanged', newConfig.language);
      }
    });
    broadcastToDrawingOverlays('app:languageChanged', newConfig.language);
  }
  let hotkeyResults = null;
  if (newConfig.hotkeys) {
    hotkeyResults = registerAppHotkeys(newConfig.hotkeys);
  }
  return { ...res, hotkeyResults };
});

function registerAppHotkeys(hotkeys) {
  const mainWin = getMainWindow();
  return hotkeyManager.registerHotkeys(mainWin, hotkeys, {
    onRecordStop: () => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('hotkey:trigger', 'recordStop');
      }
    },
    onPauseResume: () => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('hotkey:trigger', 'pauseResume');
      }
    },
    onScreenshot: () => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('hotkey:trigger', 'screenshot');
      }
    },
    onToggleDrawing: () => createDrawingOverlay(),
    onPointerLocator: triggerPointerLocator
  });
}

ipcMain.handle('hotkey:pause', () => {
  hotkeyManager.unregisterAll();
  return { paused: true };
});

ipcMain.handle('hotkey:resume', () => {
  const cfg = storageService.getConfig();
  return registerAppHotkeys(cfg.hotkeys);
});

ipcMain.on('config:saveSync', (event, newConfig) => {
  const res = storageService.saveConfig(newConfig);
  if (newConfig && newConfig.recording) {
    syncCursorOverlayState(newConfig.recording);
  }
  if (newConfig && newConfig.language) {
    const windows = [getSelectionOverlay(), getMiniController()];
    windows.forEach(win => {
      if (win && !win.isDestroyed()) {
        win.webContents.send('app:languageChanged', newConfig.language);
      }
    });
    broadcastToDrawingOverlays('app:languageChanged', newConfig.language);
  }
  if (newConfig && newConfig.hotkeys) {
    registerAppHotkeys(newConfig.hotkeys);
  }
  event.returnValue = res;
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

// IPC: Security Policy
ipcMain.handle('policy:get', () => securityPolicyService.getSecurityPolicy());

// IPC: Storage & Files
ipcMain.handle('storage:getRecordings', () => storageService.getRecordings());
ipcMain.handle('storage:deleteRecording', (_event, filePath) => storageService.deleteRecording(filePath));
ipcMain.handle('storage:renameRecording', (_event, { filePath, newName }) => storageService.renameRecording(filePath, newName));
ipcMain.handle('storage:exportEvidenceZip', (_event, filePath) => storageService.exportEvidenceZip(filePath));
ipcMain.handle('storage:openFolder', async () => await storageService.openOutputFolder());
ipcMain.handle('storage:openFile', async (_event, filePath) => await storageService.openFile(filePath));
ipcMain.handle('storage:showInFolder', (_event, filePath) => storageService.showInFolder(filePath));

// IPC: Google Drive Cloud Integration
ipcMain.handle('gdrive:getStatus', () => {
  const policy = securityPolicyService.getSecurityPolicy();
  if (!policy.allowGoogleDrive) {
    return { connected: false, disabledByPolicy: true, email: '', clientId: '', tokenExpiry: 0 };
  }
  return googleDriveService.getStatus();
});
ipcMain.handle('gdrive:connectWithToken', (_event, params) => {
  if (!securityPolicyService.getSecurityPolicy().allowGoogleDrive) {
    return { success: false, disabledByPolicy: true, error: 'Google Drive is disabled by Corporate SI Policy.' };
  }
  return googleDriveService.connectWithToken(params);
});
ipcMain.handle('gdrive:startOAuth', (_event, params) => {
  if (!securityPolicyService.getSecurityPolicy().allowGoogleDrive) {
    return { success: false, disabledByPolicy: true, error: 'Google Drive is disabled by Corporate SI Policy.' };
  }
  return googleDriveService.startOAuthFlow(params);
});
ipcMain.handle('gdrive:disconnect', () => googleDriveService.disconnect());
ipcMain.handle('gdrive:uploadAndShare', async (_event, { filePath, makePublic = false }) => {
  return await googleDriveService.uploadAndShare(filePath, { makePublic: Boolean(makePublic) });
});
async function openExternalUrlSafe(targetUrl) {
  if (!targetUrl || (!targetUrl.startsWith('https://') && !targetUrl.startsWith('http://'))) {
    return { success: false, error: 'Invalid URL' };
  }
  try {
    await shell.openExternal(targetUrl);
    return { success: true };
  } catch (err) {
    console.warn('[shell:openExternal] Failed, trying Windows fallback:', err && err.message);
    if (process.platform === 'win32') {
      try {
        const { spawn } = require('child_process');
        const child = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', targetUrl], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true
        });
        child.unref();
        return { success: true, fallback: 'rundll32' };
      } catch (fallbackErr) {
        return { success: false, error: fallbackErr.message };
      }
    }
    return { success: false, error: err && err.message };
  }
}

ipcMain.handle('shell:openExternal', async (_event, targetUrl) => {
  return await openExternalUrlSafe(targetUrl);
});

// IPC: Application Auto-Updater (GitHub Releases + Clean Install Pipeline)
ipcMain.handle('updater:getInfo', () => {
  return {
    currentVersion: updateService.getCurrentVersion(),
    ...updateService.detectInstallContext(),
    repoSlug: updateService.getRepoSlug(),
    repoUrl: updateService.getRepoUrl()
  };
});

ipcMain.handle('updater:check', async () => {
  return await updateService.checkForUpdates();
});

ipcMain.handle('updater:download', async (_event, params) => {
  return await updateService.downloadUpdate(params, (progress) => {
    const mainWin = getMainWindow();
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('updater:progress', progress);
    }
  });
});

ipcMain.handle('updater:cancelDownload', () => {
  return updateService.cancelDownload();
});

ipcMain.handle('updater:install', (_event, params) => {
  const res = updateService.prepareAndLaunchUpdate(params);
  if (res && res.success) {
    setTimeout(() => {
      forceQuitForUpdate();
    }, 250);
  }
  return res;
});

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

    // 1. Independent Captions (.vtt / .srt) Generation:
    // Captions are saved whenever generateCaptions is enabled and captions content is provided,
    // completely INDEPENDENT of whether autoGenerateBugReport or includeTelemetry is enabled!
    const shouldSaveCaptions = defectData.generateCaptions !== undefined
      ? !!defectData.generateCaptions
      : (config.recording?.generateCaptions !== false && config.qa?.generateCaptions !== false);

    let captionsResult = null;
    if (shouldSaveCaptions && (defectData.vttContent || defectData.srtContent)) {
      captionsResult = defectReportService.saveCaptions(fullPath, defectData);
    }

    // 2. Independent Defect Report (.md / .json) Generation:
    // Markdown/JSON Defect Report is generated whenever autoGenerateBugReport is enabled,
    // completely INDEPENDENT of whether captions or telemetry are enabled!
    const shouldAutoReport = defectData.autoGenerateBugReport !== undefined
      ? !!defectData.autoGenerateBugReport
      : !!config.qa.autoGenerateBugReport;

    const shouldIncludeTelemetry = defectData.includeTelemetry !== undefined
      ? !!defectData.includeTelemetry
      : (config.qa.includeSystemSpecs !== false && config.qa.includeTelemetry !== false);

    let reportResult = null;
    if (shouldAutoReport) {
      reportResult = defectReportService.generateReport(fullPath, defectData, {
        includeTelemetry: shouldIncludeTelemetry,
        includeCaptions: shouldSaveCaptions
      });
    }

    return {
      success: true,
      filePath: fullPath,
      folderPath: session.folderPath,
      folderName: session.folderName,
      filename,
      captions: captionsResult,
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

    const shouldAutoReport = defectData.autoGenerateBugReport !== undefined
      ? !!defectData.autoGenerateBugReport
      : !!config.qa.autoGenerateBugReport;

    const shouldIncludeTelemetry = defectData.includeTelemetry !== undefined
      ? !!defectData.includeTelemetry
      : (config.qa.includeSystemSpecs !== false && config.qa.includeTelemetry !== false);

    let reportResult = null;
    if (shouldAutoReport) {
      reportResult = defectReportService.generateReport(fullPath, defectData, {
        includeTelemetry: shouldIncludeTelemetry,
        includeCaptions: false
      });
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
    closeMiniController();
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
  const nextBounds = {
    x: bounds.x !== undefined ? bounds.x : cur.x,
    y: bounds.y !== undefined ? bounds.y : cur.y,
    width: bounds.width !== undefined ? bounds.width : cur.width,
    height: bounds.height !== undefined ? bounds.height : cur.height
  };
  selWin.setBounds(nextBounds);
  emitBounds();
});

ipcMain.handle('overlay:getBounds', () => {
  return getSelectionTargetArea();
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
  const isRecording = !!(state && state.isRecording);
  setDrawingOverlayRecordingActive(isRecording);

  const selWin = getSelectionOverlay();
  if (selWin && !selWin.isDestroyed()) {
    if (isRecording && selWin.isMinimized()) {
      selWin.restore();
      selWin.showInactive();
    }
    selWin.webContents.send('recorder:state', state);
  }
  const miniWin = getMiniController();
  if (miniWin && !miniWin.isDestroyed()) {
    miniWin.webContents.send('recorder:state', state);
  }
  const drawWin = getDrawingOverlay();
  if (drawWin && !drawWin.isDestroyed()) {
    drawWin.webContents.send('recorder:state', state);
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
  if (!selWin || selWin.isDestroyed()) return;

  const curBounds = selWin.getBounds();
  const currentDisplay = screen.getDisplayMatching(curBounds);
  const workArea = currentDisplay.workArea || currentDisplay.bounds;
  const scale = currentDisplay.scaleFactor || 1;

  let targetW = 854;
  let targetH = 480;

  switch (preset) {
    case '1080p':
      targetW = scale > 1 ? Math.round(1920 / scale) : 1920;
      targetH = scale > 1 ? Math.round(1080 / scale) : 1080;
      break;
    case '720p':
    case '1280x720':
      targetW = scale > 1 ? Math.round(1280 / scale) : 1280;
      targetH = scale > 1 ? Math.round(720 / scale) : 720;
      break;
    case '480p':
    case '854x480':
      targetW = 854;
      targetH = 480;
      break;
    case '800x600':
      targetW = 800;
      targetH = 600;
      break;
    case '640x480':
      targetW = 640;
      targetH = 480;
      break;
    case '640x360':
      targetW = 640;
      targetH = 360;
      break;
    case 'square':
    case '600x600':
      targetW = 600;
      targetH = 600;
      break;
    default:
      targetW = Math.min(800, Math.round(workArea.width * 0.65));
      targetH = Math.min(500, Math.round((workArea.height - 38) * 0.65));
  }

  // Ensure preset bounds comfortably fit within monitor workArea with margins,
  // preventing it from covering the entire screen.
  const maxW = Math.max(320, workArea.width - 40);
  const maxH = Math.max(200, workArea.height - 78);
  targetW = Math.min(targetW, maxW);
  targetH = Math.min(targetH, maxH);

  const newX = Math.round(workArea.x + (workArea.width - targetW) / 2);
  const newY = Math.round(workArea.y + (workArea.height - (targetH + 38)) / 2);

  selWin.setBounds({
    x: newX,
    y: newY,
    width: targetW,
    height: targetH + 38
  });

  emitBounds();
});

// Drawing Overlay controls
ipcMain.on('drawing:close', () => {
  closeDrawingOverlay();
});

ipcMain.on('drawing:syncState', (event, state) => {
  syncDrawingState(state, event.sender.id);
});

ipcMain.on('drawing:clearAll', () => {
  clearAllDrawingOverlays();
});

ipcMain.on('drawing:action', (_event, action, payload) => {
  const mainWin = getMainWindow();
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('overlay:action', action, payload);
  }
});

// Mini Controller Window Actions ('Hide program during recording')
ipcMain.handle('program:setHiddenState', (_event, shouldHide, options) => {
  const mainWin = getMainWindow();
  const selWin = getSelectionOverlay();
  const isRectangle = options?.mode === 'rectangle' || (selWin && !selWin.isDestroyed() && selWin.isVisible());

  if (shouldHide) {
    // Only launch floating mini controller if NOT using Target Rectangle mode,
    // as the Target Rectangle overlay already includes its own integrated control frame and live timer.
    if (!isRectangle) {
      const miniWin = createMiniController();
      if (miniWin) {
        const currentLang = storageService.getConfig().language || 'en';
        const sendInitialState = () => {
          if (!miniWin.isDestroyed()) {
            miniWin.webContents.send('app:languageChanged', currentLang);
            miniWin.webContents.send('recorder:state', { isRecording: true, isPaused: false });
          }
        };
        if (miniWin.webContents.isLoading()) {
          miniWin.webContents.once('did-finish-load', sendInitialState);
        } else {
          sendInitialState();
        }
      }
    } else {
      // In Target Rectangle mode, guarantee floating mini controller is closed
      closeMiniController();
    }

    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.minimize();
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

// Integration & Test Tools IPC Handlers
ipcMain.handle('integration:apiExecute', async (_event, spec) => {
  return await apiTesterService.executeRequest(spec || {});
});

ipcMain.handle('integration:dbTestConnection', async (_event, profile) => {
  return await databaseService.testConnection(profile || {});
});

ipcMain.handle('integration:dbExecuteQuery', async (_event, payload) => {
  return await databaseService.executeQuery(payload || {});
});

ipcMain.handle('integration:dbAnalyzeSql', async (_event, sql) => {
  return databaseService.analyzeSqlSafety(sql || '');
});

ipcMain.handle('integration:securityStatus', async () => {
  return { dpapiAvailable: secretStoreService.isDpapiAvailable() };
});
