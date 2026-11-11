const { BrowserWindow } = require('electron');
const path = require('path');

let mainWindowInstance = null;

function createMainWindow() {
  const iconPath = process.platform === 'win32'
    ? path.join(__dirname, '../../../assets/icons/icon.ico')
    : path.join(__dirname, '../../../assets/icons/icon.png');

  mainWindowInstance = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 840,
    minHeight: 560,
    backgroundColor: '#0c1017',
    icon: iconPath,
    title: 'QACapture - High-Precision Defect & Screen Recording Studio',
    webPreferences: {
      preload: path.join(__dirname, '../../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    }
  });

  mainWindowInstance.loadFile(path.join(__dirname, '../../renderer/index.html'));

  mainWindowInstance.on('closed', () => {
    mainWindowInstance = null;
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
