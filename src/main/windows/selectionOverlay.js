const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

let selectionWindow = null;
let savedNormalBounds = null;

function createSelectionOverlay(initialBounds, onBoundsChange) {
  if (selectionWindow && !selectionWindow.isDestroyed()) {
    selectionWindow.show();
    selectionWindow.focus();
    if (onBoundsChange) {
      const b = selectionWindow.getBounds();
      onBoundsChange({
        x: b.x,
        y: b.y + 38,
        width: b.width,
        height: b.height - 38
      });
    }
    return selectionWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const defaultBounds = initialBounds || {
    x: Math.round(primaryDisplay.bounds.x + (primaryDisplay.bounds.width - 1280) / 2),
    y: Math.round(primaryDisplay.bounds.y + (primaryDisplay.bounds.height - 720) / 2),
    width: 1280,
    height: 720
  };

  savedNormalBounds = { ...defaultBounds, height: defaultBounds.height + 38 };

  selectionWindow = new BrowserWindow({
    x: defaultBounds.x,
    y: defaultBounds.y,
    width: defaultBounds.width,
    height: defaultBounds.height + 38,
    minWidth: 320,
    minHeight: 200,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/overlayPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false
    }
  });

  // Windows DWM Screen Capture Exclusion:
  // Excludes the floating rectangle window, outlines, and controls from desktop screen capture & screenshots.
  try {
    selectionWindow.setContentProtection(true);
  } catch (err) {
    console.warn('Failed to setContentProtection on selectionWindow:', err);
  }

  selectionWindow.loadFile(path.join(__dirname, '../../renderer/overlays/selection.html'));

  const emitBounds = () => {
    if (!selectionWindow || selectionWindow.isDestroyed()) return;
    const b = selectionWindow.getBounds();
    const targetArea = {
      x: b.x,
      y: b.y + 38,
      width: b.width,
      height: b.height - 38
    };
    if (onBoundsChange) {
      onBoundsChange(targetArea);
    }
  };

  selectionWindow.on('resize', emitBounds);
  selectionWindow.on('move', emitBounds);
  selectionWindow.once('ready-to-show', emitBounds);
  emitBounds();

  selectionWindow.on('closed', () => {
    selectionWindow = null;
  });

  return selectionWindow;
}

function getSelectionOverlay() {
  return selectionWindow;
}

function closeSelectionOverlay() {
  if (selectionWindow && !selectionWindow.isDestroyed()) {
    selectionWindow.close();
    selectionWindow = null;
  }
}

function minimizeSelectionOverlay() {
  if (selectionWindow && !selectionWindow.isDestroyed()) {
    selectionWindow.minimize();
  }
}

function toggleMaximizeSelectionOverlay() {
  if (!selectionWindow || selectionWindow.isDestroyed()) return;
  const primaryDisplay = screen.getPrimaryDisplay();
  const currentBounds = selectionWindow.getBounds();

  if (
    currentBounds.width >= primaryDisplay.bounds.width - 10 &&
    currentBounds.height >= primaryDisplay.bounds.height - 10
  ) {
    // Restore
    if (savedNormalBounds) {
      selectionWindow.setBounds(savedNormalBounds);
    } else {
      selectionWindow.setBounds({
        x: Math.round(primaryDisplay.bounds.x + 100),
        y: Math.round(primaryDisplay.bounds.y + 100),
        width: 1280,
        height: 760
      });
    }
  } else {
    // Maximize to full display
    savedNormalBounds = { ...currentBounds };
    selectionWindow.setBounds({
      x: primaryDisplay.bounds.x,
      y: primaryDisplay.bounds.y,
      width: primaryDisplay.bounds.width,
      height: primaryDisplay.bounds.height
    });
  }
}

module.exports = {
  createSelectionOverlay,
  getSelectionOverlay,
  closeSelectionOverlay,
  minimizeSelectionOverlay,
  toggleMaximizeSelectionOverlay
};
