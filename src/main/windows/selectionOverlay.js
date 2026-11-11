const { BrowserWindow, screen } = require('electron');
const path = require('path');

let selectionWindow = null;

function createSelectionOverlay(initialBounds, onBoundsChange) {
  if (selectionWindow) {
    selectionWindow.show();
    selectionWindow.focus();
    return selectionWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const defaultBounds = initialBounds || {
    x: Math.round(primaryDisplay.bounds.x + (primaryDisplay.bounds.width - 1280) / 2),
    y: Math.round(primaryDisplay.bounds.y + (primaryDisplay.bounds.height - 720) / 2),
    width: 1280,
    height: 720
  };

  selectionWindow = new BrowserWindow({
    x: defaultBounds.x,
    y: defaultBounds.y,
    width: defaultBounds.width,
    height: defaultBounds.height + 40, // extra height for top control bar
    minWidth: 400,
    minHeight: 300,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/overlayPreload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  selectionWindow.loadFile(path.join(__dirname, '../../renderer/overlays/selection.html'));

  const emitBounds = () => {
    if (!selectionWindow || selectionWindow.isDestroyed()) return;
    const b = selectionWindow.getBounds();
    const targetArea = {
      x: b.x,
      y: b.y + 40, // offset for top control header
      width: b.width,
      height: b.height - 40
    };
    if (onBoundsChange) {
      onBoundsChange(targetArea);
    }
  };

  selectionWindow.on('resize', emitBounds);
  selectionWindow.on('move', emitBounds);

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

module.exports = {
  createSelectionOverlay,
  getSelectionOverlay,
  closeSelectionOverlay
};
