const path = require('path');
const os = require('os');

const DEFAULT_CONFIG = {
  version: '1.0.0',
  language: 'en', // 'en', 'pt-BR', 'es'
  recording: {
    format: 'mp4', // mp4 (H.264/AAC - universal Windows compatible) or webm
    fps: 60,
    videoBitrate: 8000000, // 8 Mbps
    audioBitrate: 192000,  // 192 kbps
    includeMicrophone: true,
    includeSystemAudio: true,
    generateCaptions: true, // Auto speech-to-text subtitle generation
    hideDuringRecording: true, // Hide main program during recording and show floating mini widget
    selectedAudioInput: 'default',
    captureMode: 'screen', // 'screen', 'rectangle', 'window', 'game', 'audio'
    targetArea: { x: 100, y: 100, width: 1280, height: 720 },
    showCursor: true,
    clickEffect: true,
    pointerLocator: true,
    cursorHighlight: true,
    cursorHighlightColor: '#FFE600',
    cursorHighlightSize: 40,
    cursorHighlightOpacity: 0.35,
    highlightClicks: true,
    highlightKeypresses: true,
    countdownSeconds: 3
  },
  qa: {
    autoGenerateBugReport: true,
    generateCaptions: true,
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
  outputDirectory: path.join(os.homedir(), 'Videos', 'QACaptureTool')
};

module.exports = {
  DEFAULT_CONFIG
};
