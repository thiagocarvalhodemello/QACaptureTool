const path = require('path');
const os = require('os');

const DEFAULT_CONFIG = {
  version: '1.0.0',
  recording: {
    format: 'webm', // webm (VP9/Opus) or mp4
    fps: 60,
    videoBitrate: 8000000, // 8 Mbps
    audioBitrate: 192000,  // 192 kbps
    includeMicrophone: true,
    includeSystemAudio: true,
    selectedAudioInput: 'default',
    captureMode: 'screen', // 'screen', 'rectangle', 'window', 'audio'
    targetArea: { x: 100, y: 100, width: 1280, height: 720 },
    showCursor: true,
    highlightClicks: true,
    highlightKeypresses: true,
    countdownSeconds: 3
  },
  qa: {
    autoGenerateBugReport: true,
    projectPrefix: 'BUG-',
    includeSystemSpecs: true,
    severityDefault: 'Major',
    environmentTemplate: 'Default QA Windows Environment'
  },
  hotkeys: {
    recordStop: 'F12',
    pauseResume: 'Shift+F12',
    screenshot: 'F11',
    toggleDrawing: 'Ctrl+Shift+D'
  },
  outputDirectory: path.join(os.homedir(), 'Videos', 'QACapture')
};

module.exports = {
  DEFAULT_CONFIG
};
