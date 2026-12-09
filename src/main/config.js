// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const path = require('path');
const os = require('os');

const DEFAULT_CONFIG = {
  version: '1.7.0',
  language: 'en', // 'en', 'pt-BR', 'es'
  theme: 'light', // 'light' (default), 'warm-paper', 'arctic-mint', 'dark', 'midnight-indigo', 'nord-frost', 'dracula-neon', 'emerald-matrix'
  fontFamily: 'modern-sans', // 'modern-sans', 'geometric', 'tech-studio', 'developer-mono', 'editorial'
  recording: {
    format: 'mp4', // mp4 (H.264/AAC - universal Windows compatible) or webm
    fps: 60,
    videoBitrate: 8000000, // 8 Mbps
    audioBitrate: 192000,  // 192 kbps
    includeMicrophone: true,
    includeSystemAudio: true,
    generateCaptions: true, // Auto speech-to-text subtitle generation
    hideDuringRecording: false, // Default to false so user can showcase the program while recording (floating mini widget used if toggled on)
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
    includeTelemetry: true,
    includeMachineIdentity: false,
    severityDefault: 'Major',
    environmentTemplate: 'Default QA Windows Environment'
  },
  hotkeys: {
    recordStop: 'F12',
    pauseResume: 'Shift+F12',
    screenshot: 'F11',
    toggleDrawing: 'Ctrl+Shift+D',
    pointerLocator: 'Ctrl+Shift+L'
  },
  googleDrive: {
    connected: false,
    email: '',
    accessToken: '',
    refreshToken: '',
    tokenExpiry: 0,
    clientId: '',
    clientSecret: '',
    sharePublicByDefault: false
  },
  updates: {
    autoCheck: true,
    keepUserConfig: true
  },
  testMass: {
    activeCategoryId: 'clientes',
    categories: [
      { id: 'clientes', name: 'Clientes', rawText: '', splitLabel: false, usedValues: [] },
      { id: 'produtos', name: 'Produtos', rawText: '', splitLabel: false, usedValues: [] },
      { id: 'usuarios', name: 'Usuários / Contas', rawText: '', splitLabel: false, usedValues: [] },
      { id: 'codigos', name: 'Códigos / Cupons', rawText: '', splitLabel: false, usedValues: [] }
    ]
  },
  integrationTools: {
    apiSavedRequests: [],
    apiHistory: [],
    dbProfiles: [],
    dbQueryHistory: [],
    dbSafeMode: true,
    dbMaxRows: 1000
  },
  outputDirectory: path.join(os.homedir(), 'Videos', 'QACaptureTool')
};

module.exports = {
  DEFAULT_CONFIG
};
