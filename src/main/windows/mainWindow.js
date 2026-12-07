// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const { BrowserWindow, app } = require('electron');
const path = require('path');

let mainWindowInstance = null;
let isExplicitQuit = false;

function createMainWindow() {
  const iconPath = process.platform === 'win32'
    ? path.join(__dirname, '../../../assets/icons/icon.ico')
    : path.join(__dirname, '../../../assets/icons/icon.png');

  mainWindowInstance = new BrowserWindow({
    width: 990,
    height: 700,
    minWidth: 840,
    minHeight: 580,
    backgroundColor: '#0c1017',
    icon: iconPath,
    title: 'QACaptureTool - Defect & Screen Studio',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      backgroundThrottling: false
    }
  });

  try {
    mainWindowInstance.setMenuBarVisibility(false);
    mainWindowInstance.removeMenu();
  } catch (_) {}

  // Windows DWM Screen Capture Inclusion:
  // Explicitly ensure the main window is capturable (setContentProtection: false)
  // so users can showcase the program in screenshots & screen recordings.
  try {
    mainWindowInstance.setContentProtection(false);
  } catch (err) {
    console.warn('Failed to setContentProtection on mainWindowInstance:', err);
  }

  mainWindowInstance.loadFile(path.join(__dirname, '../../renderer/index.html'));

  mainWindowInstance.on('restore', () => {
    try {
      const { closeMiniController } = require('./miniControllerWindow');
      closeMiniController();
    } catch (_) {}
  });

  mainWindowInstance.on('close', () => {
    try {
      const storageService = require('../services/storageService');
      storageService.saveConfig(storageService.getConfig());
    } catch (_) {}
  });

  mainWindowInstance.on('closed', () => {
    mainWindowInstance = null;
    app.quit();
  });

  return mainWindowInstance;
}

function getMainWindow() {
  return mainWindowInstance;
}

module.exports = {
  createMainWindow,
  getMainWindow
};
