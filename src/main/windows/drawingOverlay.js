const { BrowserWindow, screen } = require('electron');
const path = require('path');

let drawingWindow = null;

function createDrawingOverlay() {
  if (drawingWindow) {
    if (drawingWindow.isVisible()) {
      drawingWindow.hide();
      return null;
    } else {
      drawingWindow.show();
      drawingWindow.focus();
      return drawingWindow;
    }
  }

  const primaryDisplay = screen.getPrimaryDisplay();

  drawingWindow = new BrowserWindow({
    x: primaryDisplay.bounds.x,
    y: primaryDisplay.bounds.y,
    width: primaryDisplay.bounds.width,
    height: primaryDisplay.bounds.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/drawingPreload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  drawingWindow.loadFile(path.join(__dirname, '../../renderer/overlays/drawing.html'));

  drawingWindow.on('closed', () => {
    drawingWindow = null;
  });

  return drawingWindow;
}

function getDrawingOverlay() {
  return drawingWindow;
}

function closeDrawingOverlay() {
  if (drawingWindow && !drawingWindow.isDestroyed()) {
    drawingWindow.close();
    drawingWindow = null;
  }
}

module.exports = {
  createDrawingOverlay,
  getDrawingOverlay,
  closeDrawingOverlay
};
