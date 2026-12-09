// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { BrowserWindow, screen } = require('electron');
const path = require('path');
const mouseHookService = require('../services/mouseHookService');

// One transparent overlay window per display so mixed-DPI and multi-monitor
// bounds never get clamped or mis-scaled by Windows/Chromium.
const cursorWindows = new Map(); // displayId -> BrowserWindow
let currentConfig = {
  clickEffect: false,
  pointerLocator: false,
  cursorHighlight: false,
  cursorHighlightColor: '#FFE600',
  cursorHighlightSize: 40,
  cursorHighlightOpacity: 0.35
};

let cursorTrackingTimer = null;
let lastX = -1;
let lastY = -1;
let lastActiveDisplayId = null;
let hookAttached = false;
let displayListenersAttached = false;
let mainWindowRef = null;

function setMainWindowRef(win) {
  mainWindowRef = win;
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.once('did-finish-load', () => {
      if (mainWindowRef && !mainWindowRef.isDestroyed()) {
        mainWindowRef.webContents.send('cursor:config', currentConfig);
      }
    });
  }
}

function setTrackedWindowSource(sourceId) {
  let hwnd = '0';
  if (typeof sourceId === 'string' && sourceId.startsWith('window:')) {
    const parts = sourceId.split(':');
    if (parts[1] && /^\d+$/.test(parts[1])) {
      hwnd = parts[1];
    }
  }
  mouseHookService.trackWindow(hwnd);
}

function forwardToMainWindow(channel, payload) {
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    try {
      mainWindowRef.webContents.send(channel, payload);
    } catch (_) {}
  }
}

function getTargetWindowForPoint(pt) {
  if (cursorWindows.size === 0) return null;
  const targetDisplay = screen.getDisplayNearestPoint(pt);
  let win = cursorWindows.get(targetDisplay.id);
  if (win && !win.isDestroyed()) {
    return { win, displayId: targetDisplay.id };
  }
  for (const [displayId, candidate] of cursorWindows.entries()) {
    if (candidate && !candidate.isDestroyed()) {
      return { win: candidate, displayId };
    }
  }
  return null;
}

function sendEventAtPoint(event, pt) {
  const target = getTargetWindowForPoint(pt);
  if (!target) return;

  const { win, displayId } = target;
  if (lastActiveDisplayId !== null && lastActiveDisplayId !== displayId) {
    const prevWin = cursorWindows.get(lastActiveDisplayId);
    if (prevWin && !prevWin.isDestroyed() && prevWin.isVisible()) {
      prevWin.webContents.send('cursor:event', { type: 'leave' });
    }
  }
  lastActiveDisplayId = displayId;

  if (!win.isVisible()) return;
  const bounds = win.getBounds();
  const payload = {
    ...event,
    x: pt.x,
    y: pt.y,
    canvasX: pt.x - bounds.x,
    canvasY: pt.y - bounds.y
  };
  win.webContents.send('cursor:event', payload);
  forwardToMainWindow('cursor:event', payload);
}

function handleHookEvent(event) {
  if (event && event.type === 'windowBounds' && event.rect) {
    try {
      const dipRect = screen.screenToDipRect(null, event.rect);
      forwardToMainWindow('cursor:windowBounds', {
        hwnd: event.hwnd,
        ...dipRect
      });
    } catch (_) {}
    return;
  }
  if (cursorWindows.size === 0) return;
  const pt = screen.getCursorScreenPoint();
  sendEventAtPoint(event, pt);
}

function startCursorTracking() {
  if (cursorTrackingTimer) return;
  cursorTrackingTimer = setInterval(() => {
    if (cursorWindows.size === 0) return;
    const pt = screen.getCursorScreenPoint();
    if (pt.x !== lastX || pt.y !== lastY) {
      lastX = pt.x;
      lastY = pt.y;
      sendEventAtPoint({ type: 'move' }, pt);
    }
  }, 16);
}

function stopCursorTracking() {
  if (cursorTrackingTimer) {
    clearInterval(cursorTrackingTimer);
    cursorTrackingTimer = null;
  }
}

function createWindowForDisplay(display) {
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
    focusable: false,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/cursorPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false
    }
  });

  // Enforce exact display bounds so Windows does not clamp to primary display
  try {
    win.setBounds({ x, y, width, height });
  } catch (_) {}

  win.setAlwaysOnTop(true, 'screen-saver');
  try {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch (_) {}
  win.setIgnoreMouseEvents(true);
  win.loadFile(path.join(__dirname, '../../renderer/overlays/cursor.html'));
  win.showInactive();

  win.webContents.once('did-finish-load', () => {
    if (!win.isDestroyed()) {
      win.webContents.send('cursor:config', currentConfig);
      const pt = screen.getCursorScreenPoint();
      const nearest = screen.getDisplayNearestPoint(pt);
      if (nearest.id === display.id) {
        const bounds = win.getBounds();
        lastActiveDisplayId = display.id;
        win.webContents.send('cursor:event', {
          type: 'move',
          x: pt.x,
          y: pt.y,
          canvasX: pt.x - bounds.x,
          canvasY: pt.y - bounds.y
        });
      }
    }
  });

  win.on('closed', () => {
    cursorWindows.delete(display.id);
    if (lastActiveDisplayId === display.id) {
      lastActiveDisplayId = null;
    }
    if (cursorWindows.size === 0) {
      stopCursorTracking();
    }
  });

  cursorWindows.set(display.id, win);
  return win;
}

function syncDisplays() {
  const displays = screen.getAllDisplays();
  const activeIds = new Set(displays.map(d => d.id));

  for (const [displayId, win] of cursorWindows.entries()) {
    if (!activeIds.has(displayId) || !win || win.isDestroyed()) {
      if (win && !win.isDestroyed()) {
        try { win.close(); } catch (_) {}
      }
      cursorWindows.delete(displayId);
    }
  }

  for (const display of displays) {
    const existing = cursorWindows.get(display.id);
    if (existing && !existing.isDestroyed()) {
      const b = existing.getBounds();
      const db = display.bounds;
      if (b.x !== db.x || b.y !== db.y || b.width !== db.width || b.height !== db.height) {
        try { existing.setBounds(db); } catch (_) {}
      }
      if (!existing.isVisible()) {
        existing.showInactive();
      }
    } else {
      createWindowForDisplay(display);
    }
  }
}

function onDisplaysChanged() {
  if (cursorWindows.size > 0) {
    syncDisplays();
  }
}

function attachDisplayListeners() {
  if (displayListenersAttached) return;
  displayListenersAttached = true;
  screen.on('display-added', onDisplaysChanged);
  screen.on('display-removed', onDisplaysChanged);
  screen.on('display-metrics-changed', onDisplaysChanged);
}

function detachDisplayListeners() {
  if (!displayListenersAttached) return;
  displayListenersAttached = false;
  screen.removeListener('display-added', onDisplaysChanged);
  screen.removeListener('display-removed', onDisplaysChanged);
  screen.removeListener('display-metrics-changed', onDisplaysChanged);
}

function createCursorOverlay() {
  syncDisplays();
  attachDisplayListeners();

  if (!hookAttached) {
    mouseHookService.addListener(handleHookEvent);
    mouseHookService.start();
    hookAttached = true;
  }

  startCursorTracking();
  return getCursorOverlay();
}

function getCursorOverlay(point) {
  if (cursorWindows.size === 0) return null;

  if (point && typeof point.x === 'number' && typeof point.y === 'number') {
    const target = getTargetWindowForPoint(point);
    return target ? target.win : null;
  }

  const primary = screen.getPrimaryDisplay();
  const primaryWin = cursorWindows.get(primary.id);
  if (primaryWin && !primaryWin.isDestroyed()) {
    return primaryWin;
  }

  for (const win of cursorWindows.values()) {
    if (win && !win.isDestroyed()) return win;
  }
  return null;
}

function closeCursorOverlay() {
  stopCursorTracking();
  detachDisplayListeners();
  lastActiveDisplayId = null;

  for (const win of Array.from(cursorWindows.values())) {
    if (win && !win.isDestroyed()) {
      try { win.close(); } catch (_) {}
    }
  }
  cursorWindows.clear();

  if (hookAttached) {
    mouseHookService.removeListener(handleHookEvent);
    hookAttached = false;
  }
  mouseHookService.stop();
}

function updateCursorConfig(newConfig) {
  currentConfig = { ...currentConfig, ...newConfig };
  for (const win of cursorWindows.values()) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('cursor:config', currentConfig);
    }
  }
  forwardToMainWindow('cursor:config', currentConfig);

  const needsOverlay = !!(
    currentConfig.cursorHighlight ||
    currentConfig.clickEffect ||
    currentConfig.pointerLocator
  );

  if (needsOverlay) {
    createCursorOverlay();
  } else {
    stopCursorTracking();
    for (const win of cursorWindows.values()) {
      if (win && !win.isDestroyed() && win.isVisible()) {
        win.hide();
      }
    }
  }
}

function syncCursorOverlayState(recordingConfig = {}) {
  const effectiveConfig = {
    clickEffect: Boolean(recordingConfig.clickEffect),
    pointerLocator: Boolean(recordingConfig.pointerLocator),
    cursorHighlight: Boolean(recordingConfig.cursorHighlight),
    cursorHighlightColor: recordingConfig.cursorHighlightColor || '#FFE600',
    cursorHighlightSize: recordingConfig.cursorHighlightSize || 40,
    cursorHighlightOpacity: recordingConfig.cursorHighlightOpacity || 0.35
  };

  updateCursorConfig(effectiveConfig);
}

module.exports = {
  createCursorOverlay,
  getCursorOverlay,
  closeCursorOverlay,
  updateCursorConfig,
  syncCursorOverlayState,
  setMainWindowRef,
  setTrackedWindowSource
};
