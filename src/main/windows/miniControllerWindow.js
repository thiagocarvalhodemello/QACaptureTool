const { BrowserWindow, screen } = require('electron');
const path = require('path');

let miniControllerWin = null;

function createMiniController() {
  if (miniControllerWin && !miniControllerWin.isDestroyed()) {
    miniControllerWin.show();
    return miniControllerWin;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const width = 360;
  const height = 54;
  const x = Math.round(primaryDisplay.bounds.x + (primaryDisplay.bounds.width - width) / 2);
  const y = primaryDisplay.bounds.y + 24;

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
    skipTaskbar: false,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/miniPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false
    }
  });

  // Windows DWM Screen Capture Exclusion:
  // Hides floating mini controller widget from screen capture/recording.
  try {
    miniControllerWin.setContentProtection(true);
  } catch (err) {
    console.warn('Failed to setContentProtection on miniControllerWin:', err);
  }

  miniControllerWin.loadFile(path.join(__dirname, '../../renderer/overlays/miniController.html'));

  miniControllerWin.on('closed', () => {
    miniControllerWin = null;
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
  closeMiniController
};
