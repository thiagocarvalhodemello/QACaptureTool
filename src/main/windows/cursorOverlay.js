const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const mouseHookService = require('../services/mouseHookService');

let cursorWindow = null;
let currentConfig = {
  clickEffect: true,
  pointerLocator: true,
  cursorHighlight: true,
  cursorHighlightColor: '#FFE600',
  cursorHighlightSize: 40,
  cursorHighlightOpacity: 0.35
};

function getVirtualScreenBounds() {
  const displays = screen.getAllDisplays();
  let minX = 0, minY = 0, maxX = 0, maxY = 0;
  for (const d of displays) {
    minX = Math.min(minX, d.bounds.x);
    minY = Math.min(minY, d.bounds.y);
    maxX = Math.max(maxX, d.bounds.x + d.bounds.width);
    maxY = Math.max(maxY, d.bounds.y + d.bounds.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function handleHookEvent(event) {
  if (cursorWindow && !cursorWindow.isDestroyed() && cursorWindow.isVisible()) {
    const bounds = cursorWindow.getBounds();
    const pt = (event.x !== undefined && event.y !== undefined) ? event : screen.getCursorScreenPoint();
    const relEvent = {
      ...event,
      x: pt.x,
      y: pt.y,
      canvasX: pt.x - bounds.x,
      canvasY: pt.y - bounds.y
    };
    cursorWindow.webContents.send('cursor:event', relEvent);
  }
}

let cursorTrackingTimer = null;
let lastX = -1, lastY = -1;

function startCursorTracking() {
  if (cursorTrackingTimer) return;
  cursorTrackingTimer = setInterval(() => {
    if (!cursorWindow || cursorWindow.isDestroyed() || !cursorWindow.isVisible()) return;
    const pt = screen.getCursorScreenPoint();
    if (pt.x !== lastX || pt.y !== lastY) {
      lastX = pt.x;
      lastY = pt.y;
      const bounds = cursorWindow.getBounds();
      cursorWindow.webContents.send('cursor:event', {
        type: 'move',
        x: pt.x,
        y: pt.y,
        canvasX: pt.x - bounds.x,
        canvasY: pt.y - bounds.y
      });
    }
  }, 16);
}

function stopCursorTracking() {
  if (cursorTrackingTimer) {
    clearInterval(cursorTrackingTimer);
    cursorTrackingTimer = null;
  }
}

function createCursorOverlay() {
  if (cursorWindow && !cursorWindow.isDestroyed()) {
    if (!cursorWindow.isVisible()) {
      cursorWindow.showInactive();
    }
    return cursorWindow;
  }

  const vBounds = getVirtualScreenBounds();

  cursorWindow = new BrowserWindow({
    x: vBounds.x,
    y: vBounds.y,
    width: vBounds.width,
    height: vBounds.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/cursorPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false
    }
  });

  cursorWindow.setIgnoreMouseEvents(true);
  cursorWindow.loadFile(path.join(__dirname, '../../renderer/overlays/cursor.html'));

  cursorWindow.webContents.once('did-finish-load', () => {
    if (cursorWindow && !cursorWindow.isDestroyed()) {
      cursorWindow.webContents.send('cursor:config', currentConfig);
      // Send initial cursor point
      const pt = screen.getCursorScreenPoint();
      const bounds = cursorWindow.getBounds();
      cursorWindow.webContents.send('cursor:event', {
        type: 'move',
        x: pt.x,
        y: pt.y,
        canvasX: pt.x - bounds.x,
        canvasY: pt.y - bounds.y
      });
    }
  });

  // Start native mouse hook listener
  mouseHookService.addListener(handleHookEvent);
  mouseHookService.start();

  cursorWindow.on('closed', () => {
    stopCursorTracking();
    cursorWindow = null;
  });

  startCursorTracking();
  return cursorWindow;
}

function getCursorOverlay() {
  return cursorWindow;
}

function closeCursorOverlay() {
  stopCursorTracking();
  if (cursorWindow && !cursorWindow.isDestroyed()) {
    cursorWindow.close();
    cursorWindow = null;
  }
  mouseHookService.removeListener(handleHookEvent);
  mouseHookService.stop();
}

function updateCursorConfig(newConfig) {
  currentConfig = { ...currentConfig, ...newConfig };
  if (cursorWindow && !cursorWindow.isDestroyed()) {
    cursorWindow.webContents.send('cursor:config', currentConfig);
  }

  const needsOverlay = !!(
    currentConfig.cursorHighlight ||
    currentConfig.clickEffect ||
    currentConfig.pointerLocator
  );

  if (needsOverlay) {
    if (!cursorWindow || cursorWindow.isDestroyed()) {
      createCursorOverlay();
    } else if (!cursorWindow.isVisible()) {
      cursorWindow.showInactive();
      startCursorTracking();
    }
  } else if (cursorWindow && !cursorWindow.isDestroyed()) {
    cursorWindow.hide();
    stopCursorTracking();
  }
}

function syncCursorOverlayState(recordingConfig) {
  const needsOverlay = !!(
    recordingConfig.cursorHighlight ||
    recordingConfig.clickEffect ||
    recordingConfig.pointerLocator
  );

  updateCursorConfig({
    clickEffect: recordingConfig.clickEffect !== false,
    pointerLocator: recordingConfig.pointerLocator !== false,
    cursorHighlight: recordingConfig.cursorHighlight !== false,
    cursorHighlightColor: recordingConfig.cursorHighlightColor || '#FFE600',
    cursorHighlightSize: recordingConfig.cursorHighlightSize || 40,
    cursorHighlightOpacity: recordingConfig.cursorHighlightOpacity || 0.35
  });

  if (needsOverlay) {
    if (!cursorWindow || cursorWindow.isDestroyed()) {
      createCursorOverlay();
    } else if (!cursorWindow.isVisible()) {
      cursorWindow.showInactive();
    }
  } else if (cursorWindow && !cursorWindow.isDestroyed()) {
    cursorWindow.hide();
  }
}

module.exports = {
  createCursorOverlay,
  getCursorOverlay,
  closeCursorOverlay,
  updateCursorConfig,
  syncCursorOverlayState
};
