// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { BrowserWindow, screen } = require('electron');
const path = require('path');

let miniControllerWin = null;

function setMiniControllerRecordingActive(_active) {
  // Maintained as safe no-op for any external callers
}

function createMiniController() {
  if (miniControllerWin && !miniControllerWin.isDestroyed()) {
    if (miniControllerWin.isMinimized()) miniControllerWin.restore();
    miniControllerWin.show();
    miniControllerWin.focus();
    return miniControllerWin;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const width = 360;
  const height = 54;
  const x = Math.round(primaryDisplay.bounds.x + (primaryDisplay.bounds.width - width) / 2);
  const y = primaryDisplay.bounds.y + 24;

  const iconPath = process.platform === 'win32'
    ? path.join(__dirname, '../../../assets/icons/icon.ico')
    : path.join(__dirname, '../../../assets/icons/icon.png');

  miniControllerWin = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    hasShadow: true,
    skipTaskbar: true,
    show: true,
    icon: iconPath,
    title: 'QACaptureTool - Mini Controller',
    webPreferences: {
      preload: path.join(__dirname, '../../preload/miniPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false
    }
  });

  // Windows DWM Screen Capture Exclusion:
  // Exclude the floating mini controller widget from capture so it is never burned into recordings.
  try {
    miniControllerWin.setContentProtection(true);
  } catch (err) {
    console.warn('Failed to setContentProtection on miniControllerWin:', err);
  }

  miniControllerWin.loadFile(path.join(__dirname, '../../renderer/overlays/miniController.html'));

  miniControllerWin.on('closed', () => {
    miniControllerWin = null;
    // Safety guard: If floating mini widget is closed unexpectedly, restore main program
    try {
      const { getMainWindow } = require('./mainWindow');
      const mainWin = getMainWindow();
      if (mainWin && !mainWin.isDestroyed() && (mainWin.isMinimized() || !mainWin.isVisible())) {
        if (mainWin.isMinimized()) mainWin.restore();
        mainWin.show();
        mainWin.focus();
      }
    } catch (_) {}
  });

  return miniControllerWin;
}

function getMiniController() {
  return miniControllerWin;
}

function closeMiniController() {
  if (miniControllerWin && !miniControllerWin.isDestroyed()) {
    miniControllerWin.close();
    miniControllerWin = null;
  }
}

module.exports = {
  createMiniController,
  getMiniController,
  closeMiniController,
  setMiniControllerRecordingActive
};
