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
    webPreferences: {
      preload: path.join(__dirname, '../../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      backgroundThrottling: false
    }
  });

  // Windows DWM Screen Capture Exclusion:
  // Hides the main tool window from screen capture/recording so it never blocks desktop evidence.
  try {
    mainWindowInstance.setContentProtection(true);
  } catch (err) {
    console.warn('Failed to setContentProtection on mainWindowInstance:', err);
  }

  mainWindowInstance.loadFile(path.join(__dirname, '../../renderer/index.html'));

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
