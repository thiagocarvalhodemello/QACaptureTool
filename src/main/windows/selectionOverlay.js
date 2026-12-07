// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

let selectionWindow = null;
let savedNormalBounds = null;
let currentOnBoundsChange = null;

function computeTargetArea(b) {
  if (!b) return null;
  const allDisplays = screen.getAllDisplays();
  const currentDisplay = screen.getDisplayMatching(b);
  const displayIndex = allDisplays.findIndex(d => d.id === currentDisplay.id);
  const validIndex = displayIndex >= 0 ? displayIndex : 0;
  const sourceId = `screen:${validIndex}:0`;
  const scaleFactor = currentDisplay.scaleFactor || 1;

  const contentY = b.y + 38;
  const contentH = Math.max(16, b.height - 38);

  return {
    x: b.x,
    y: contentY,
    width: b.width,
    height: contentH,
    localX: b.x - currentDisplay.bounds.x,
    localY: contentY - currentDisplay.bounds.y,
    localWidth: b.width,
    localHeight: contentH,
    displayId: currentDisplay.id,
    displayIndex: validIndex,
    sourceId: sourceId,
    scaleFactor: scaleFactor,
    displayWidth: currentDisplay.bounds.width,
    displayHeight: currentDisplay.bounds.height
  };
}

function emitBounds() {
  if (!selectionWindow || selectionWindow.isDestroyed()) return;
  const b = selectionWindow.getBounds();
  const targetArea = computeTargetArea(b);
  if (currentOnBoundsChange && targetArea) {
    currentOnBoundsChange(targetArea);
  }
}

function getSelectionTargetArea() {
  if (selectionWindow && !selectionWindow.isDestroyed()) {
    const b = selectionWindow.isMinimized() && savedNormalBounds
      ? savedNormalBounds
      : selectionWindow.getBounds();
    return computeTargetArea(b);
  }
  return null;
}

function createSelectionOverlay(initialBounds, onBoundsChange) {
  if (onBoundsChange) {
    currentOnBoundsChange = onBoundsChange;
  }

  if (selectionWindow && !selectionWindow.isDestroyed()) {
    if (selectionWindow.isMinimized()) {
      selectionWindow.restore();
    }
    selectionWindow.show();
    selectionWindow.focus();
    emitBounds();
    return selectionWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const workArea = primaryDisplay.workArea || primaryDisplay.bounds;
  const initialW = Math.min(800, Math.max(480, Math.round(workArea.width * 0.65)));
  const initialH = Math.min(500, Math.max(320, Math.round((workArea.height - 38) * 0.65)));

  const defaultBounds = initialBounds || {
    x: Math.round(workArea.x + (workArea.width - initialW) / 2),
    y: Math.round(workArea.y + (workArea.height - (initialH + 38)) / 2),
    width: initialW,
    height: initialH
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
  // Exclude the rectangle overlay window from capture so that the viewfinder outline,
  // crosshairs, and control header are never burned into the output recording.
  try {
    selectionWindow.setContentProtection(true);
  } catch (err) {
    console.warn('Failed to setContentProtection on selectionWindow:', err);
  }

  selectionWindow.loadFile(path.join(__dirname, '../../renderer/overlays/selection.html'));

  selectionWindow.on('resize', emitBounds);
  selectionWindow.on('move', emitBounds);
  selectionWindow.on('restore', emitBounds);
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
    if (!selectionWindow.isMinimized()) {
      savedNormalBounds = selectionWindow.getBounds();
    }
    selectionWindow.minimize();
  }
}

function toggleMaximizeSelectionOverlay() {
  if (!selectionWindow || selectionWindow.isDestroyed()) return;
  const currentBounds = selectionWindow.getBounds();
  const targetDisplay = screen.getDisplayMatching(currentBounds);
  const dispBounds = targetDisplay.bounds;

  if (
    currentBounds.width >= dispBounds.width - 10 &&
    currentBounds.height >= dispBounds.height - 10
  ) {
    // Restore
    if (savedNormalBounds) {
      selectionWindow.setBounds(savedNormalBounds);
    } else {
      const restoreW = Math.min(800, Math.round(dispBounds.width * 0.65));
      const restoreH = Math.min(500, Math.round((dispBounds.height - 38) * 0.65));
      selectionWindow.setBounds({
        x: Math.round(dispBounds.x + (dispBounds.width - restoreW) / 2),
        y: Math.round(dispBounds.y + (dispBounds.height - (restoreH + 38)) / 2),
        width: restoreW,
        height: restoreH + 38
      });
    }
  } else {
    // Maximize to full target display
    savedNormalBounds = { ...currentBounds };
    selectionWindow.setBounds({
      x: dispBounds.x,
      y: dispBounds.y,
      width: dispBounds.width,
      height: dispBounds.height
    });
  }
  emitBounds();
}

module.exports = {
  createSelectionOverlay,
  getSelectionOverlay,
  getSelectionTargetArea,
  computeTargetArea,
  emitBounds,
  closeSelectionOverlay,
  minimizeSelectionOverlay,
  toggleMaximizeSelectionOverlay
};
