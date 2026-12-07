// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { globalShortcut } = require('electron');

class HotkeyManager {
  constructor() {
    this.callbacks = {};
    this.lastMainWindow = null;
    this.lastConfig = null;
  }

  registerHotkeys(mainWindow, hotkeyConfig, callbacks) {
    this.unregisterAll();
    this.lastMainWindow = mainWindow;
    this.callbacks = callbacks || this.callbacks || {};

    const normalized = {
      recordStop: hotkeyConfig?.recordStop || 'F12',
      pauseResume: hotkeyConfig?.pauseResume || 'Shift+F12',
      screenshot: hotkeyConfig?.screenshot || 'F11',
      toggleDrawing: hotkeyConfig?.toggleDrawing || 'Ctrl+Shift+D',
      pointerLocator: hotkeyConfig?.pointerLocator || 'Ctrl+Shift+L'
    };
    this.lastConfig = normalized;

    const entries = [
      ['recordStop', normalized.recordStop, () => this.callbacks.onRecordStop && this.callbacks.onRecordStop()],
      ['pauseResume', normalized.pauseResume, () => this.callbacks.onPauseResume && this.callbacks.onPauseResume()],
      ['screenshot', normalized.screenshot, () => this.callbacks.onScreenshot && this.callbacks.onScreenshot()],
      ['toggleDrawing', normalized.toggleDrawing, () => this.callbacks.onToggleDrawing && this.callbacks.onToggleDrawing()],
      ['pointerLocator', normalized.pointerLocator, () => this.callbacks.onPointerLocator && this.callbacks.onPointerLocator()]
    ];

    const registered = [];
    const failed = [];

    for (const [key, accelerator, handler] of entries) {
      if (!accelerator) continue;
      try {
        const ok = globalShortcut.register(accelerator, handler);
        if (ok) {
          registered.push({ key, accelerator });
        } else {
          failed.push({ key, accelerator, reason: 'Already in use by another application' });
        }
      } catch (err) {
        failed.push({ key, accelerator, reason: err.message });
      }
    }

    console.log('Registered global QA hotkeys:', normalized, { registered: registered.length, failed });
    return { registered, failed };
  }

  resume() {
    if (this.lastConfig) {
      return this.registerHotkeys(this.lastMainWindow, this.lastConfig, this.callbacks);
    }
    return { registered: [], failed: [] };
  }

  unregisterAll() {
    try {
      globalShortcut.unregisterAll();
    } catch (err) {
      console.error('Error unregistering shortcuts:', err);
    }
  }
}

module.exports = new HotkeyManager();
