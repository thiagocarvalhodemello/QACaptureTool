// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { BrowserWindow, screen } = require('electron');
const path = require('path');

// One transparent overlay window per display so annotations work on any monitor.
const drawingWindows = new Map(); // displayId -> BrowserWindow
let isRecordingActive = false;
let currentSharedState = {
  tool: 'pen',
  color: '#ef4444',
  step: 1
};

function setDrawingOverlayRecordingActive(active) {
  isRecordingActive = !!active;
}

function broadcastToDrawingOverlays(channel, payload, excludeWebContentsId = null) {
  for (const win of drawingWindows.values()) {
    if (win && !win.isDestroyed()) {
      if (excludeWebContentsId !== null && win.webContents.id === excludeWebContentsId) {
        continue;
      }
      try {
        win.webContents.send(channel, payload);
      } catch (_) {}
    }
  }
}

function createWindowForDisplay(display, showToolbar) {
  const { x, y, width, height } = display.bounds;

  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/drawingPreload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  try {
    win.setBounds({ x, y, width, height });
  } catch (_) {}

  win.setAlwaysOnTop(true, 'screen-saver');
  try {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch (_) {}

  win.loadFile(path.join(__dirname, '../../renderer/overlays/drawing.html'));

  win.webContents.once('did-finish-load', () => {
    if (!win.isDestroyed()) {
      win.webContents.send('drawing:syncState', {
        ...currentSharedState,
        showToolbar
      });
    }
  });

  win.on('closed', () => {
    drawingWindows.delete(display.id);
  });

  drawingWindows.set(display.id, win);
  return win;
}

function createDrawingOverlay() {
  // Toggle visibility if overlays already exist
  let anyExisting = false;
  let anyVisible = false;
  for (const [id, win] of drawingWindows.entries()) {
    if (!win || win.isDestroyed()) {
      drawingWindows.delete(id);
    } else {
      anyExisting = true;
      if (win.isVisible()) anyVisible = true;
    }
  }

  const cursorPt = screen.getCursorScreenPoint();
  const activeDisplay = screen.getDisplayNearestPoint(cursorPt);

  if (anyExisting) {
    if (anyVisible) {
      for (const win of drawingWindows.values()) {
        if (win && !win.isDestroyed()) win.hide();
      }
      return null;
    } else {
      const displays = screen.getAllDisplays();
      for (const d of displays) {
        let win = drawingWindows.get(d.id);
        if (!win || win.isDestroyed()) {
          win = createWindowForDisplay(d, d.id === activeDisplay.id);
        } else {
          try { win.setBounds(d.bounds); } catch (_) {}
          win.showInactive();
          win.webContents.send('drawing:syncState', {
            ...currentSharedState,
            showToolbar: d.id === activeDisplay.id
          });
        }
      }
      const activeWin = drawingWindows.get(activeDisplay.id) || getDrawingOverlay();
      if (activeWin && !activeWin.isDestroyed()) activeWin.focus();
      return activeWin;
    }
  }

  const displays = screen.getAllDisplays();
  for (const d of displays) {
    createWindowForDisplay(d, d.id === activeDisplay.id);
  }

  const activeWin = drawingWindows.get(activeDisplay.id) || getDrawingOverlay();
  if (activeWin && !activeWin.isDestroyed()) {
    activeWin.focus();
  }
  return activeWin;
}

function getDrawingOverlay() {
  const primary = screen.getPrimaryDisplay();
  const primaryWin = drawingWindows.get(primary.id);
  if (primaryWin && !primaryWin.isDestroyed()) return primaryWin;

  for (const win of drawingWindows.values()) {
    if (win && !win.isDestroyed()) return win;
  }
  return null;
}

function syncDrawingState(state, senderWebContentsId = null) {
  if (state && typeof state === 'object') {
    currentSharedState = { ...currentSharedState, ...state };
    broadcastToDrawingOverlays('drawing:syncState', state, senderWebContentsId);
  }
}

function clearAllDrawingOverlays() {
  currentSharedState.step = 1;
  broadcastToDrawingOverlays('drawing:clearAll', {});
}

function closeDrawingOverlay() {
  for (const win of Array.from(drawingWindows.values())) {
    if (win && !win.isDestroyed()) {
      try { win.close(); } catch (_) {}
    }
  }
  drawingWindows.clear();
}

module.exports = {
  createDrawingOverlay,
  getDrawingOverlay,
  closeDrawingOverlay,
  setDrawingOverlayRecordingActive,
  broadcastToDrawingOverlays,
  syncDrawingState,
  clearAllDrawingOverlays
};
