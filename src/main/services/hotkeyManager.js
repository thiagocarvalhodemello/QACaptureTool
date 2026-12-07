// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { globalShortcut } = require('electron');

class HotkeyManager {
  constructor() {
    this.callbacks = {};
  }

  registerHotkeys(mainWindow, hotkeyConfig, callbacks) {
    this.unregisterAll();
    this.callbacks = callbacks || {};

    const {
      recordStop = 'F12',
      pauseResume = 'Shift+F12',
      screenshot = 'F11',
      toggleDrawing = 'Ctrl+Shift+D',
      pointerLocator = 'Ctrl+Shift+L'
    } = hotkeyConfig || {};

    try {
      if (recordStop) {
        globalShortcut.register(recordStop, () => {
          if (this.callbacks.onRecordStop) this.callbacks.onRecordStop();
        });
      }

      if (pauseResume) {
        globalShortcut.register(pauseResume, () => {
          if (this.callbacks.onPauseResume) this.callbacks.onPauseResume();
        });
      }

      if (screenshot) {
        globalShortcut.register(screenshot, () => {
          if (this.callbacks.onScreenshot) this.callbacks.onScreenshot();
        });
      }

      if (toggleDrawing) {
        globalShortcut.register(toggleDrawing, () => {
          if (this.callbacks.onToggleDrawing) this.callbacks.onToggleDrawing();
        });
      }

      if (pointerLocator) {
        globalShortcut.register(pointerLocator, () => {
          if (this.callbacks.onPointerLocator) this.callbacks.onPointerLocator();
        });
      }

      console.log('Registered global QA hotkeys:', { recordStop, pauseResume, screenshot, toggleDrawing, pointerLocator });
    } catch (err) {
      console.error('Failed to register global shortcuts:', err);
    }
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
