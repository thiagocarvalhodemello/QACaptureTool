// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

document.addEventListener('DOMContentLoaded', async () => {
  // Elements
  const btnRec = document.getElementById('btnRec');
  const btnPause = document.getElementById('btnPause');
  const btnScreenshot = document.getElementById('btnScreenshot');
  const btnOpenFolder = document.getElementById('btnOpenFolder');
  const btnToggleDrawing = document.getElementById('btnToggleDrawing');
  const btnRefreshSources = document.getElementById('btnRefreshSources');
  const btnRefreshLibrary = document.getElementById('btnRefreshLibrary');
  const btnOpenLibraryFolder = document.getElementById('btnOpenLibraryFolder');
  const btnBrowseOutput = document.getElementById('btnBrowseOutput');
  const btnSaveSettings = document.getElementById('btnSaveSettings');
  const btnSaveVideoAudio = document.getElementById('btnSaveVideoAudio');
  const saveConfirmationAlert = document.getElementById('saveConfirmationAlert');
  const saveVideoAudioAlert = document.getElementById('saveVideoAudioAlert');

  const recBtnLabel = document.getElementById('recBtnLabel');
  const statusBadge = document.getElementById('statusBadge');
  const statusText = document.getElementById('statusText');
  const displayTimecode = document.getElementById('displayTimecode');
  const displayFileSize = document.getElementById('displayFileSize');
  const selectSource = document.getElementById('selectSource');
  const livePreview = document.getElementById('livePreview');
  const previewPlaceholder = document.getElementById('previewPlaceholder');
  const previewResolution = document.getElementById('previewResolution');
  const inputOutputDir = document.getElementById('inputOutputDir');
  const recordingsList = document.getElementById('recordingsList');
  const selLanguage = document.getElementById('selLanguage');
  const selTheme = document.getElementById('selTheme');
  const themeCardsGrid = document.getElementById('themeCardsGrid');
  const selFontFamily = document.getElementById('selFontFamily');
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  const themeToggleIcon = document.getElementById('themeToggleIcon');
  const chkAutoDefectReport = document.getElementById('chkAutoDefectReport');
  const chkIncludeTelemetry = document.getElementById('chkIncludeTelemetry');
  const chkGenerateCaptions = document.getElementById('chkGenerateCaptions');
  const chkHideDuringRecording = document.getElementById('chkHideDuringRecording');
  const chkAutoCheckUpdates = document.getElementById('chkAutoCheckUpdates');
  const fpsBadge = document.getElementById('fpsBadge');

  // Video & Audio Settings Elements
  const selFormat = document.getElementById('selFormat');
  const selFps = document.getElementById('selFps');
  const selBitrate = document.getElementById('selBitrate');
  const chkShowCursor = document.getElementById('chkShowCursor');
  const chkClickEffect = document.getElementById('chkClickEffect');
  const chkPointerLocator = document.getElementById('chkPointerLocator');
  const chkCursorHighlight = document.getElementById('chkCursorHighlight');
  const highlightCustomizationPanel = document.getElementById('highlightCustomizationPanel');
  const cursorHighlightColor = document.getElementById('cursorHighlightColor');
  const cursorHighlightSize = document.getElementById('cursorHighlightSize');
  const highlightSizeLabel = document.getElementById('highlightSizeLabel');
  const previewHalo = document.getElementById('previewHalo');
  const colorSwatches = document.querySelectorAll('.color-swatch-btn');
  const chkSysAudio = document.getElementById('chkSysAudio');
  const chkMicAudio = document.getElementById('chkMicAudio');
  const selMicDevice = document.getElementById('selMicDevice');

  // Hotkey Elements
  const hkRecordStop = document.getElementById('hkRecordStop');
  const hkPauseResume = document.getElementById('hkPauseResume');
  const hkScreenshot = document.getElementById('hkScreenshot');
  const hkDrawing = document.getElementById('hkDrawing');
  const hkPointerLocator = document.getElementById('hkPointerLocator');
  const btnResetHotkeys = document.getElementById('btnResetHotkeys');
  const hotkeyStatusMsg = document.getElementById('hotkeyStatusMsg');

  function hexToRgba(hex, alpha) {
    let c = (hex || '#FFE600').replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    const num = parseInt(c, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function updateHighlightPreview(color, size) {
    if (highlightSizeLabel) highlightSizeLabel.textContent = `${size}px`;
    if (previewHalo) {
      previewHalo.style.width = `${size}px`;
      previewHalo.style.height = `${size}px`;
      previewHalo.style.backgroundColor = hexToRgba(color, 0.4);
      previewHalo.style.border = `2px solid ${hexToRgba(color, 0.85)}`;
    }
  }

  // In-memory recordings cache for Library
  let currentRecordings = [];

  // Load config & edition security policy
  let appConfig = (window.qaAPI && window.qaAPI.getConfig)
    ? await window.qaAPI.getConfig()
    : { recording: {}, qa: {}, hotkeys: {} };

  const securityPolicy = (window.qaAPI && window.qaAPI.getSecurityPolicy)
    ? await window.qaAPI.getSecurityPolicy()
    : {
      edition: 'standard',
      isCorporate: false,
      allowGoogleDrive: true,
      allowPublicDriveLinks: false,
      allowAutoUpdater: true,
      allowCloudSpeechRecognition: true,
      allowMachineIdentityInReports: false,
      defaultAudioCaptureEnabled: true,
      requireAudioEnableConfirmation: false,
      warnOnRemoteDesktopCapture: false
    };

  const editionCorpBadge = document.getElementById('editionCorpBadge');
  const rdsSecurityWarning = document.getElementById('rdsSecurityWarning');
  const gdriveSettingsGroup = document.getElementById('gdriveSettingsGroup');
  const chkGdrivePublicLink = document.getElementById('chkGdrivePublicLink');
  const updatesSettingsGroup = document.getElementById('updatesSettingsGroup');
  const aboutUpdateCard = document.getElementById('aboutUpdateCard');

  // Centralized full settings harvester and persistent auto-save
  function gatherAllCurrentSettings() {
    const chosenFps = parseInt(selFps?.value || String(appConfig.recording?.fps || 60), 10);
    const captionsChecked = chkGenerateCaptions ? chkGenerateCaptions.checked : true;
    const hideChecked = chkHideDuringRecording ? chkHideDuringRecording.checked : false;
    const autoReportChecked = chkAutoDefectReport ? chkAutoDefectReport.checked : true;
    const telemetryChecked = chkIncludeTelemetry ? chkIncludeTelemetry.checked : true;
    const chosenLang = selLanguage ? selLanguage.value : (appConfig.language || 'en');
    const chosenTheme = selTheme ? selTheme.value : (appConfig.theme || 'light');
    const chosenFont = selFontFamily ? selFontFamily.value : (appConfig.fontFamily || 'modern-sans');
    const chosenOutputDir = inputOutputDir ? inputOutputDir.value : (appConfig.outputDirectory || '');

    return {
      language: chosenLang,
      theme: chosenTheme,
      fontFamily: chosenFont,
      outputDirectory: chosenOutputDir,
      recording: {
        ...appConfig.recording,
        format: selFormat?.value || appConfig.recording?.format || 'mp4',
        fps: chosenFps,
        videoBitrate: parseInt(selBitrate?.value || String(appConfig.recording?.videoBitrate || 8000000), 10),
        showCursor: chkShowCursor?.checked ?? true,
        clickEffect: chkClickEffect?.checked ?? true,
        pointerLocator: chkPointerLocator?.checked ?? true,
        cursorHighlight: chkCursorHighlight?.checked ?? true,
        cursorHighlightColor: cursorHighlightColor?.value || '#FFE600',
        cursorHighlightSize: parseInt(cursorHighlightSize?.value || '40', 10),
        includeSystemAudio: chkSysAudio?.checked ?? true,
        includeMicrophone: chkMicAudio?.checked ?? true,
        selectedAudioInput: selMicDevice?.value || 'default',
        generateCaptions: captionsChecked,
        hideDuringRecording: hideChecked
      },
      qa: {
        ...appConfig.qa,
        autoGenerateBugReport: autoReportChecked,
        includeSystemSpecs: telemetryChecked,
        includeTelemetry: telemetryChecked,
        includeMachineIdentity: Boolean(appConfig.qa?.includeMachineIdentity) && !securityPolicy.isCorporate,
        generateCaptions: captionsChecked
      },
      googleDrive: {
        ...(appConfig.googleDrive || {}),
        sharePublicByDefault: Boolean(chkGdrivePublicLink?.checked)
      },
      hotkeys: {
        ...appConfig.hotkeys,
        recordStop: hkRecordStop?.value || 'F12',
        pauseResume: hkPauseResume?.value || 'Shift+F12',
        screenshot: hkScreenshot?.value || 'F11',
        toggleDrawing: hkDrawing?.value || 'Ctrl+Shift+D',
        pointerLocator: hkPointerLocator?.value || 'Ctrl+Shift+L'
      },
      updates: {
        ...appConfig.updates,
        autoCheck: chkAutoCheckUpdates ? chkAutoCheckUpdates.checked : (appConfig.updates?.autoCheck !== false),
        keepUserConfig: appConfig.updates?.keepUserConfig !== false
      },
      testMass: appConfig.testMass,
      integrationTools: appConfig.integrationTools
    };
  }

  let autoSaveTimer = null;
  function scheduleAutoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(async () => {
      try {
        const fullSettings = gatherAllCurrentSettings();
        if (window.qaAPI && window.qaAPI.saveConfig) {
          await window.qaAPI.saveConfig(fullSettings);
        }
        appConfig = fullSettings;
      } catch (err) {
        console.error('[Settings] Auto-save error:', err);
      }
    }, 150);
  }

  function syncLiveCursorConfig() {
    const liveConfig = {
      clickEffect: chkClickEffect?.checked ?? true,
      pointerLocator: chkPointerLocator?.checked ?? true,
      cursorHighlight: chkCursorHighlight?.checked ?? true,
      cursorHighlightColor: cursorHighlightColor?.value || '#FFE600',
      cursorHighlightSize: parseInt(cursorHighlightSize?.value || '40', 10)
    };
    if (window.qaAPI && window.qaAPI.updateCursorConfig) {
      window.qaAPI.updateCursorConfig(liveConfig);
    }
    scheduleAutoSave();
  }

  // Initialize i18n
  const i18n = new window.I18nManager(appConfig.language || 'en');
  if (selLanguage) {
    selLanguage.value = appConfig.language || 'en';
  }
  i18n.applyTranslations();
  if (selLanguage) {
    selLanguage.value = appConfig.language || 'en';
  }

  // Initialize FPS Badge indicator to reflect saved selection
  const initialFps = appConfig.recording?.fps || 30;
  if (fpsBadge) {
    fpsBadge.textContent = `${initialFps} FPS`;
  }

  // Audio Meters & Captions
  const audioMeter = new window.AudioMeterManager('sysVuFill', 'micVuFill');
  const captureEngine = new window.CaptureEngine(audioMeter);
  const captionGenerator = new window.CaptionGenerator();

  function updateAudioMeterPreview() {
    if (captureEngine.isRecording) return;
    const includeSystem = chkSysAudio ? chkSysAudio.checked : true;
    const includeMic = chkMicAudio ? chkMicAudio.checked : true;
    const micId = selMicDevice?.value || 'default';
    const screenId = selectedSource ? selectedSource.id : undefined;
    audioMeter.startPreview({ includeSystem, includeMic, micId, screenSourceId: screenId });
  }

  let currentMode = 'screen';
  let availableSources = [];
  let selectedSource = null;

  // Restore General Settings values from config
  if (selLanguage) {
    selLanguage.value = appConfig.language || 'en';
  }
  if (inputOutputDir) {
    inputOutputDir.value = appConfig.outputDirectory || '';
  }
  if (chkAutoDefectReport) {
    chkAutoDefectReport.checked = appConfig.qa?.autoGenerateBugReport !== false;
  }
  if (chkIncludeTelemetry) {
    chkIncludeTelemetry.checked = appConfig.qa?.includeSystemSpecs !== false;
  }
  if (chkGenerateCaptions) {
    const isCaptions = (appConfig.recording?.generateCaptions !== false && appConfig.qa?.generateCaptions !== false);
    chkGenerateCaptions.checked = isCaptions;
  }
  if (chkHideDuringRecording) {
    chkHideDuringRecording.checked = Boolean(appConfig.recording?.hideDuringRecording);
  }
  if (chkAutoCheckUpdates) {
    chkAutoCheckUpdates.checked = appConfig.updates?.autoCheck !== false;
    chkAutoCheckUpdates.addEventListener('change', () => scheduleAutoSave());
  }
  if (chkGdrivePublicLink) {
    chkGdrivePublicLink.checked = Boolean(appConfig.googleDrive?.sharePublicByDefault);
    chkGdrivePublicLink.addEventListener('change', () => scheduleAutoSave());
  }

  // Enforce Corporate SI Policy UI restrictions
  if (securityPolicy.isCorporate) {
    editionCorpBadge?.classList.remove('hidden');
    document.title = 'QACaptureTool Corporate - Defect & Screen Studio';
    const brandNameEl = document.querySelector('.brand-name');
    if (brandNameEl) brandNameEl.textContent = 'QACaptureTool Corporate';
  }
  if (!securityPolicy.allowGoogleDrive) {
    gdriveSettingsGroup?.classList.add('hidden');
  }
  if (!securityPolicy.allowAutoUpdater) {
    updatesSettingsGroup?.classList.add('hidden');
    aboutUpdateCard?.classList.add('hidden');
    document.getElementById('btnHeaderUpdate')?.classList.add('hidden');
  }
  if (!securityPolicy.allowCloudSpeechRecognition && chkGenerateCaptions) {
    chkGenerateCaptions.checked = false;
    chkGenerateCaptions.disabled = true;
    const captionRow = chkGenerateCaptions.closest('.checkbox-row');
    if (captionRow) captionRow.classList.add('hidden');
  }

  // Restore Video & Audio Settings values from config
  if (appConfig.recording) {
    if (selFormat && appConfig.recording.format) selFormat.value = appConfig.recording.format;
    if (selFps && appConfig.recording.fps) selFps.value = String(appConfig.recording.fps);
    if (selBitrate && appConfig.recording.videoBitrate) selBitrate.value = String(appConfig.recording.videoBitrate);
    if (chkShowCursor) chkShowCursor.checked = appConfig.recording.showCursor ?? true;
    if (chkClickEffect) chkClickEffect.checked = appConfig.recording.clickEffect ?? true;
    if (chkPointerLocator) chkPointerLocator.checked = appConfig.recording.pointerLocator ?? true;
    if (chkCursorHighlight) {
      chkCursorHighlight.checked = appConfig.recording.cursorHighlight ?? true;
      if (highlightCustomizationPanel) {
        highlightCustomizationPanel.classList.toggle('hidden', !chkCursorHighlight.checked);
      }
    }
    const savedColor = appConfig.recording.cursorHighlightColor || '#FFE600';
    const savedSize = appConfig.recording.cursorHighlightSize || 40;
    if (cursorHighlightColor) cursorHighlightColor.value = savedColor;
    if (cursorHighlightSize) cursorHighlightSize.value = savedSize;
    updateHighlightPreview(savedColor, savedSize);

    colorSwatches.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.color.toLowerCase() === savedColor.toLowerCase());
    });

    if (chkSysAudio) chkSysAudio.checked = appConfig.recording.includeSystemAudio ?? true;
    if (chkMicAudio) chkMicAudio.checked = appConfig.recording.includeMicrophone ?? true;
    syncLiveCursorConfig();
  }

  // Restore Hotkeys values from config & interactive capture
  const DEFAULT_HOTKEYS = {
    recordStop: 'F12',
    pauseResume: 'Shift+F12',
    screenshot: 'F11',
    toggleDrawing: 'Ctrl+Shift+D',
    pointerLocator: 'Ctrl+Shift+L'
  };
  const hotkeyInputs = [hkRecordStop, hkPauseResume, hkScreenshot, hkDrawing, hkPointerLocator].filter(Boolean);

  function updateHotkeyTooltips() {
    const recKey = hkRecordStop?.value || DEFAULT_HOTKEYS.recordStop;
    const pauseKey = hkPauseResume?.value || DEFAULT_HOTKEYS.pauseResume;
    const snapKey = hkScreenshot?.value || DEFAULT_HOTKEYS.screenshot;
    const drawKey = hkDrawing?.value || DEFAULT_HOTKEYS.toggleDrawing;
    if (btnRec) btnRec.title = `${i18n.t('recLabel')} / ${i18n.t('stopLabel')} (${recKey})`;
    if (btnPause) btnPause.title = `${i18n.t('hkPauseResume').replace(/:$/, '')} (${pauseKey})`;
    if (btnScreenshot) btnScreenshot.title = `${i18n.t('hkSnap').replace(/:$/, '')} (${snapKey})`;
    if (btnToggleDrawing) btnToggleDrawing.title = `${i18n.t('btnDrawSteps')} (${drawKey})`;
  }

  let hotkeyStatusTimer = null;
  function showHotkeyStatus(msg, isError = false) {
    if (!hotkeyStatusMsg) return;
    clearTimeout(hotkeyStatusTimer);
    hotkeyStatusMsg.textContent = msg;
    hotkeyStatusMsg.classList.remove('hidden', 'success', 'error');
    hotkeyStatusMsg.classList.add(isError ? 'error' : 'success');
    hotkeyStatusTimer = setTimeout(() => {
      hotkeyStatusMsg.classList.add('hidden');
    }, 3200);
  }

  function eventToAccelerator(e) {
    const modKeys = new Set(['Control', 'Shift', 'Alt', 'Meta', 'OS']);
    if (modKeys.has(e.key)) return null;

    const code = e.code || '';
    let mainKey = '';
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
      mainKey = code;
    } else if (/^Key([A-Z])$/.test(code)) {
      mainKey = code.slice(3);
    } else if (/^Digit([0-9])$/.test(code)) {
      mainKey = code.slice(5);
    } else if (/^Numpad([0-9])$/.test(code)) {
      mainKey = 'num' + code.slice(6);
    } else {
      const codeMap = {
        Space: 'Space',
        Insert: 'Insert',
        Delete: 'Delete',
        Home: 'Home',
        End: 'End',
        PageUp: 'PageUp',
        PageDown: 'PageDown',
        ArrowUp: 'Up',
        ArrowDown: 'Down',
        ArrowLeft: 'Left',
        ArrowRight: 'Right',
        Tab: 'Tab',
        Backspace: 'Backspace',
        Backquote: '`',
        Minus: '-',
        Equal: '=',
        BracketLeft: '[',
        BracketRight: ']',
        Backslash: '\\',
        Semicolon: ';',
        Quote: "'",
        Comma: ',',
        Period: '.',
        Slash: '/'
      };
      if (codeMap[code]) {
        mainKey = codeMap[code];
      } else if (e.key && e.key.length === 1) {
        mainKey = e.key.toUpperCase();
      }
    }

    if (!mainKey) return null;

    const hasModifier = e.ctrlKey || e.altKey || e.shiftKey || e.metaKey;
    const isFunctionKey = /^F([1-9]|1[0-9]|2[0-4])$/.test(mainKey);
    if (!hasModifier && !isFunctionKey) {
      return null;
    }

    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    if (e.metaKey) parts.push('Super');
    parts.push(mainKey);
    return parts.join('+');
  }

  async function persistHotkeysNow(statusKey = 'hkUpdatedOk') {
    const updated = gatherAllCurrentSettings();
    appConfig = updated;
    updateHotkeyTooltips();
    if (window.qaAPI && window.qaAPI.saveConfig) {
      const res = await window.qaAPI.saveConfig(updated);
      if (res && res.hotkeyResults && res.hotkeyResults.failed && res.hotkeyResults.failed.length > 0) {
        const failedList = res.hotkeyResults.failed.map((f) => `${f.accelerator} (${f.reason})`).join(', ');
        showHotkeyStatus(failedList, true);
        return;
      }
    }
    showHotkeyStatus(i18n.t(statusKey), false);
  }

  hotkeyInputs.forEach((input) => {
    let isCapturing = false;
    let previousVal = input.value;

    const beginCapture = () => {
      if (isCapturing) return;
      isCapturing = true;
      previousVal = input.value;
      input.classList.add('is-recording');
      input.value = i18n.t('hkPressKeys');
      window.qaAPI?.pauseHotkeys?.().catch(() => {});
    };

    const endCapture = (restorePrevious = true) => {
      if (!isCapturing) return;
      isCapturing = false;
      input.classList.remove('is-recording');
      if (restorePrevious) {
        input.value = previousVal;
      }
    };

    input.addEventListener('click', beginCapture);
    input.addEventListener('focus', beginCapture);

    input.addEventListener('keydown', async (e) => {
      if (!isCapturing) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        endCapture(true);
        await window.qaAPI?.resumeHotkeys?.().catch(() => {});
        input.blur();
        return;
      }

      const accel = eventToAccelerator(e);
      if (!accel) return;

      const isDuplicate = hotkeyInputs.some((other) => other !== input && other.value.toLowerCase() === accel.toLowerCase());
      if (isDuplicate) {
        endCapture(true);
        showHotkeyStatus(i18n.t('hkDuplicateErr'), true);
        await window.qaAPI?.resumeHotkeys?.().catch(() => {});
        input.blur();
        return;
      }

      input.value = accel;
      endCapture(false);
      await persistHotkeysNow('hkUpdatedOk');
      input.blur();
    });

    input.addEventListener('blur', () => {
      if (isCapturing) {
        endCapture(true);
        window.qaAPI?.resumeHotkeys?.().catch(() => {});
      }
    });
  });

  btnResetHotkeys?.addEventListener('click', async () => {
    if (hkRecordStop) hkRecordStop.value = DEFAULT_HOTKEYS.recordStop;
    if (hkPauseResume) hkPauseResume.value = DEFAULT_HOTKEYS.pauseResume;
    if (hkScreenshot) hkScreenshot.value = DEFAULT_HOTKEYS.screenshot;
    if (hkDrawing) hkDrawing.value = DEFAULT_HOTKEYS.toggleDrawing;
    if (hkPointerLocator) hkPointerLocator.value = DEFAULT_HOTKEYS.pointerLocator;
    await persistHotkeysNow('hkResetOk');
  });

  if (appConfig.hotkeys) {
    if (hkRecordStop && appConfig.hotkeys.recordStop) hkRecordStop.value = appConfig.hotkeys.recordStop;
    if (hkPauseResume && appConfig.hotkeys.pauseResume) hkPauseResume.value = appConfig.hotkeys.pauseResume;
    if (hkScreenshot && appConfig.hotkeys.screenshot) hkScreenshot.value = appConfig.hotkeys.screenshot;
    if (hkDrawing && appConfig.hotkeys.toggleDrawing) hkDrawing.value = appConfig.hotkeys.toggleDrawing;
    if (hkPointerLocator && appConfig.hotkeys.pointerLocator) hkPointerLocator.value = appConfig.hotkeys.pointerLocator;
  }
  updateHotkeyTooltips();

  const THEME_CATALOG = [
    { id: 'light', mode: 'light', i18nKey: 'themeOptionLight', swatches: ['#f8fafc', '#ffffff', '#059669', '#0284c7'] },
    { id: 'warm-paper', mode: 'light', i18nKey: 'themeOptionWarmPaper', swatches: ['#faf8f5', '#ffffff', '#0d9488', '#c2410c'] },
    { id: 'arctic-mint', mode: 'light', i18nKey: 'themeOptionArcticMint', swatches: ['#f2fbf9', '#ffffff', '#0f766e', '#4f46e5'] },
    { id: 'dark', mode: 'dark', i18nKey: 'themeOptionDark', swatches: ['#0f1523', '#182238', '#10b981', '#06b6d4'] },
    { id: 'midnight-indigo', mode: 'dark', i18nKey: 'themeOptionMidnightIndigo', swatches: ['#101018', '#181826', '#8b5cf6', '#38bdf8'] },
    { id: 'nord-frost', mode: 'dark', i18nKey: 'themeOptionNordFrost', swatches: ['#2e3440', '#3b4252', '#a3be8c', '#88c0d0'] },
    { id: 'dracula-neon', mode: 'dark', i18nKey: 'themeOptionDraculaNeon', swatches: ['#21222c', '#2c2e3b', '#50fa7b', '#bd93f9'] },
    { id: 'emerald-matrix', mode: 'dark', i18nKey: 'themeOptionEmeraldMatrix', swatches: ['#0d1512', '#15241f', '#10b981', '#2dd4bf'] }
  ];
  const VALID_FONTS = new Set(['modern-sans', 'geometric', 'tech-studio', 'developer-mono', 'editorial']);
  let lastLightTheme = 'light';
  let lastDarkTheme = 'dark';

  const renderThemeCards = (activeId) => {
    if (!themeCardsGrid) return;
    themeCardsGrid.innerHTML = '';
    THEME_CATALOG.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-card' + (entry.id === activeId ? ' active' : '');
      btn.dataset.themeId = entry.id;

      const preview = document.createElement('div');
      preview.className = 'theme-card-preview';
      preview.style.background = entry.swatches[0];
      entry.swatches.forEach((color) => {
        const dot = document.createElement('span');
        dot.className = 'theme-swatch-dot';
        dot.style.background = color;
        preview.appendChild(dot);
      });

      const meta = document.createElement('div');
      meta.className = 'theme-card-meta';

      const nameEl = document.createElement('span');
      nameEl.className = 'theme-card-name';
      nameEl.textContent = i18n.t(entry.i18nKey);

      const badgeEl = document.createElement('span');
      badgeEl.className = 'theme-badge-mode';
      badgeEl.textContent = i18n.t(entry.mode === 'dark' ? 'themeModeDark' : 'themeModeLight');

      meta.appendChild(nameEl);
      meta.appendChild(badgeEl);
      btn.appendChild(preview);
      btn.appendChild(meta);

      btn.addEventListener('click', () => {
        applyTheme(entry.id);
        scheduleAutoSave();
      });
      themeCardsGrid.appendChild(btn);
    });
  };

  const applyTheme = (themeId) => {
    const entry = THEME_CATALOG.find((t) => t.id === themeId) || THEME_CATALOG[0];
    document.documentElement.setAttribute('data-theme', entry.id);
    document.documentElement.setAttribute('data-color-scheme', entry.mode);
    if (entry.mode === 'dark') {
      lastDarkTheme = entry.id;
    } else {
      lastLightTheme = entry.id;
    }
    if (selTheme) selTheme.value = entry.id;
    if (themeToggleIcon) themeToggleIcon.textContent = entry.mode === 'dark' ? '☀️' : '🌙';
    if (themeCardsGrid) {
      themeCardsGrid.querySelectorAll('.theme-card').forEach((card) => {
        card.classList.toggle('active', card.dataset.themeId === entry.id);
      });
    }
  };

  const applyFontFamily = (fontId) => {
    const normalized = VALID_FONTS.has(fontId) ? fontId : 'modern-sans';
    document.documentElement.setAttribute('data-font', normalized);
    if (selFontFamily) selFontFamily.value = normalized;
  };

  renderThemeCards(appConfig.theme || 'light');
  applyTheme(appConfig.theme || 'light');
  applyFontFamily(appConfig.fontFamily || 'modern-sans');

  selTheme?.addEventListener('change', () => {
    applyTheme(selTheme.value);
    scheduleAutoSave();
  });

  selFontFamily?.addEventListener('change', () => {
    applyFontFamily(selFontFamily.value);
    scheduleAutoSave();
  });

  btnThemeToggle?.addEventListener('click', () => {
    const curScheme = document.documentElement.getAttribute('data-color-scheme') === 'dark' ? 'dark' : 'light';
    applyTheme(curScheme === 'dark' ? lastLightTheme : lastDarkTheme);
    scheduleAutoSave();
  });

  // Auto-Save listeners across all settings and preferences
  inputOutputDir?.addEventListener('change', scheduleAutoSave);
  chkAutoDefectReport?.addEventListener('change', scheduleAutoSave);
  chkIncludeTelemetry?.addEventListener('change', scheduleAutoSave);
  chkGenerateCaptions?.addEventListener('change', scheduleAutoSave);
  chkHideDuringRecording?.addEventListener('change', scheduleAutoSave);

  selFormat?.addEventListener('change', scheduleAutoSave);
  selBitrate?.addEventListener('change', scheduleAutoSave);
  chkShowCursor?.addEventListener('change', scheduleAutoSave);
  chkSysAudio?.addEventListener('change', () => {
    if (chkSysAudio.checked && securityPolicy.requireAudioEnableConfirmation) {
      if (!confirm(i18n.t('corpSysAudioWarnConfirm'))) {
        chkSysAudio.checked = false;
        return;
      }
    }
    scheduleAutoSave();
    updateAudioMeterPreview();
  });
  chkMicAudio?.addEventListener('change', () => {
    if (chkMicAudio.checked && securityPolicy.requireAudioEnableConfirmation) {
      if (!confirm(i18n.t('corpMicAudioWarnConfirm'))) {
        chkMicAudio.checked = false;
        return;
      }
    }
    scheduleAutoSave();
    updateAudioMeterPreview();
  });
  selMicDevice?.addEventListener('change', () => {
    scheduleAutoSave();
    updateAudioMeterPreview();
  });

  // User interaction gesture to resume Web Audio context
  window.addEventListener('click', () => {
    audioMeter.initContext();
  });

  window.addEventListener('beforeunload', () => {
    try {
      const full = gatherAllCurrentSettings();
      if (window.qaAPI.saveConfigSync) {
        window.qaAPI.saveConfigSync(full);
      } else {
        window.qaAPI.saveConfig(full);
      }
    } catch (_) {}
  });

  // Mouse Effects Interaction Listeners
  chkCursorHighlight?.addEventListener('change', () => {
    if (highlightCustomizationPanel) {
      highlightCustomizationPanel.classList.toggle('hidden', !chkCursorHighlight.checked);
    }
    syncLiveCursorConfig();
  });

  chkClickEffect?.addEventListener('change', syncLiveCursorConfig);
  chkPointerLocator?.addEventListener('change', syncLiveCursorConfig);

  cursorHighlightSize?.addEventListener('input', () => {
    const curColor = cursorHighlightColor?.value || '#FFE600';
    const curSize = parseInt(cursorHighlightSize.value, 10);
    updateHighlightPreview(curColor, curSize);
    syncLiveCursorConfig();
  });

  cursorHighlightColor?.addEventListener('input', () => {
    const curColor = cursorHighlightColor.value;
    const curSize = parseInt(cursorHighlightSize?.value || '40', 10);
    updateHighlightPreview(curColor, curSize);
    colorSwatches.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.color.toLowerCase() === curColor.toLowerCase());
    });
    syncLiveCursorConfig();
  });

  colorSwatches.forEach(btn => {
    btn.addEventListener('click', () => {
      const selected = btn.dataset.color;
      if (cursorHighlightColor) cursorHighlightColor.value = selected;
      const curSize = parseInt(cursorHighlightSize?.value || '40', 10);
      updateHighlightPreview(selected, curSize);
      colorSwatches.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      syncLiveCursorConfig();
    });
  });

  // Immediate FPS badge update on selector change
  selFps?.addEventListener('change', () => {
    if (fpsBadge) {
      fpsBadge.textContent = `${selFps.value} FPS`;
    }
    scheduleAutoSave();
  });

  // Populate Microphone devices
  async function loadAudioInputDevices() {
    if (!selMicDevice) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter(d => d.kind === 'audioinput');
      selMicDevice.innerHTML = '<option value="default">Default System Microphone</option>';
      audioInputs.forEach((dev, idx) => {
        const opt = document.createElement('option');
        opt.value = dev.deviceId;
        opt.textContent = dev.label || `Microphone ${idx + 1}`;
        selMicDevice.appendChild(opt);
      });
      if (appConfig.recording?.selectedAudioInput) {
        selMicDevice.value = appConfig.recording.selectedAudioInput;
      }
      updateAudioMeterPreview();
    } catch (e) {
      console.warn('Could not enumerate audio devices:', e);
    }
  }
  loadAudioInputDevices();

  // Language Change Listener & Synchronization
  selLanguage?.addEventListener('change', (e) => {
    const selectedLang = e.target.value;
    i18n.setLanguage(selectedLang);
    if (selLanguage) selLanguage.value = selectedLang;
    if (recBtnLabel) {
      recBtnLabel.textContent = i18n.t(captureEngine.isRecording ? 'stopLabel' : 'recLabel');
    }
    if (window.qaAPI && window.qaAPI.broadcastLanguage) {
      window.qaAPI.broadcastLanguage(selectedLang);
    }
    renderThemeCards(selTheme ? selTheme.value : (appConfig.theme || 'light'));
    updateHotkeyTooltips();
    scheduleAutoSave();
    loadRecordingsLibrary();
    updateGDriveStatusUI();
  });

  if (window.qaAPI && window.qaAPI.onLanguageChanged) {
    window.qaAPI.onLanguageChanged((lang) => {
      if (lang && lang !== i18n.getLanguage()) {
        i18n.setLanguage(lang);
        if (selLanguage) selLanguage.value = lang;
        if (recBtnLabel) {
          recBtnLabel.textContent = i18n.t(captureEngine.isRecording ? 'stopLabel' : 'recLabel');
        }
        loadRecordingsLibrary();
        updateGDriveStatusUI();
      }
    });
  }

  // Save General Settings Handler
  btnSaveSettings?.addEventListener('click', async () => {
    const updatedConfig = gatherAllCurrentSettings();
    const res = await window.qaAPI.saveConfig(updatedConfig);
    if (res.success) {
      appConfig = updatedConfig;
      saveConfirmationAlert.classList.remove('hidden');
      setTimeout(() => {
        saveConfirmationAlert.classList.add('hidden');
      }, 3500);
    } else {
      alert('Failed to save settings: ' + res.error);
    }
  });

  // Save Video & Audio Settings Handler (Persists on application restart)
  btnSaveVideoAudio?.addEventListener('click', async () => {
    const updatedConfig = gatherAllCurrentSettings();
    const res = await window.qaAPI.saveConfig(updatedConfig);
    if (res.success) {
      appConfig = updatedConfig;
      
      const chosenFps = updatedConfig.recording.fps;
      if (fpsBadge) {
        fpsBadge.textContent = `${chosenFps} FPS`;
      }

      saveVideoAudioAlert.classList.remove('hidden');
      setTimeout(() => {
        saveVideoAudioAlert.classList.add('hidden');
      }, 3500);

      // Re-attach stream with new target framerate
      if (selectedSource) {
        await attachPreviewStream(selectedSource.id);
      }
    } else {
      alert('Failed to save video & audio settings: ' + res.error);
    }
  });

  // Directory Picker
  btnBrowseOutput?.addEventListener('click', async () => {
    const selectedPath = await window.qaAPI.selectDirectory();
    if (selectedPath) {
      inputOutputDir.value = selectedPath;
      scheduleAutoSave();
    }
  });

  // Initialize Telemetry
  try {
    if (window.qaAPI && window.qaAPI.getSystemTelemetry) {
      const telemetry = await window.qaAPI.getSystemTelemetry();
      window.BugReportGenerator.renderTelemetryGrid('telemetryDataGrid', telemetry);
    }
  } catch (err) {
    console.error('Failed to load telemetry:', err);
  }

  // Initialize Rich Steps Editor (bullets, numbering, indentation, code blocks, preview)
  if (window.StepsEditor) {
    window.StepsEditor.attach({
      textarea: document.getElementById('defectSteps'),
      toolbar: document.getElementById('defectStepsToolbar'),
      previewEl: document.getElementById('defectStepsPreview'),
      previewBtn: document.getElementById('btnToggleStepsPreview'),
      copyBtn: document.getElementById('btnCopySteps'),
      t: (k) => i18n.t(k)
    });
  }

  // Retractable Sidebar Navigation (Icons-only Toggle)
  const appSidebar = document.getElementById('appSidebar') || document.querySelector('.app-sidebar');
  const btnToggleSidebar = document.getElementById('btnToggleSidebar');

  function setSidebarRetracted(retracted) {
    if (!appSidebar) return;
    if (retracted) {
      appSidebar.classList.add('retracted', 'collapsed');
      localStorage.setItem('sidebarRetracted', 'true');
    } else {
      appSidebar.classList.remove('retracted', 'collapsed');
      localStorage.setItem('sidebarRetracted', 'false');
    }
  }

  btnToggleSidebar?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isRetracted = appSidebar.classList.contains('retracted') || appSidebar.classList.contains('collapsed');
    setSidebarRetracted(!isRetracted);
  });

  if (localStorage.getItem('sidebarRetracted') === 'true') {
    setSidebarRetracted(true);
  }

  // Tab Navigation & Collapsible Submenu Groups
  const navItems = document.querySelectorAll('.nav-item[data-tab]');
  const tabPages = document.querySelectorAll('.tab-page');
  const navGroups = document.querySelectorAll('.nav-group');

  navGroups.forEach((group) => {
    const toggleBtn = group.querySelector('.nav-group-toggle');
    toggleBtn?.addEventListener('click', () => {
      const isCollapsed = appSidebar?.classList.contains('retracted') || appSidebar?.classList.contains('collapsed');
      if (isCollapsed) {
        setSidebarRetracted(false);
        group.classList.add('open');
        toggleBtn.setAttribute('aria-expanded', 'true');
        return;
      }
      const isOpen = group.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetTab = item.dataset.tab;
      navItems.forEach(n => n.classList.remove('active'));
      tabPages.forEach(p => p.classList.remove('active'));

      item.classList.add('active');
      const targetPage = document.getElementById(`tab-${targetTab}`);
      if (targetPage) targetPage.classList.add('active');

      navGroups.forEach((group) => {
        const toggleBtn = group.querySelector('.nav-group-toggle');
        const hasActiveChild = group.contains(item);
        group.classList.toggle('has-active', hasActiveChild);
        if (hasActiveChild && !group.classList.contains('open')) {
          group.classList.add('open');
          toggleBtn?.setAttribute('aria-expanded', 'true');
        }
      });

      if (targetTab === 'library') {
        loadRecordingsLibrary();
      }
    });
  });

  // Mode Selection
  const modeCards = document.querySelectorAll('.mode-card');
  modeCards.forEach(card => {
    card.addEventListener('click', async () => {
      modeCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      currentMode = card.dataset.mode;

      if (currentMode === 'rectangle') {
        await window.qaAPI.toggleSelectionOverlay(true);
        if (window.qaAPI?.getSelectionBounds) {
          try {
            const liveBounds = await window.qaAPI.getSelectionBounds();
            if (liveBounds) {
              captureEngine.setTargetBounds(liveBounds);
            }
          } catch (_) {}
        }
      } else {
        await window.qaAPI.toggleSelectionOverlay(false);
      }

      await refreshSources();
    });
  });

  // Source Selector
  async function refreshSources() {
    try {
      const types = currentMode === 'window' ? ['window'] : ['screen', 'window'];
      availableSources = await window.qaAPI.getSources({ types });

      selectSource.innerHTML = '';
      if (availableSources.length === 0) {
        selectSource.innerHTML = '<option value="">No sources found</option>';
        return;
      }

      availableSources.forEach((src) => {
        const opt = document.createElement('option');
        const kindLabel = src.id.startsWith('screen') ? 'Display' : 'Window';
        const fullLabel = `${src.name} (${kindLabel})`;
        const displayName = src.name.length > 85 ? `${src.name.slice(0, 82)}...` : src.name;
        opt.value = src.id;
        opt.textContent = `${displayName} (${kindLabel})`;
        opt.title = fullLabel;
        selectSource.appendChild(opt);
      });

      let targetSource = null;
      if (currentMode === 'rectangle' && captureEngine.targetBounds?.sourceId) {
        targetSource = availableSources.find(s => s.id === captureEngine.targetBounds.sourceId || (captureEngine.targetBounds.displayId && s.display_id === String(captureEngine.targetBounds.displayId)));
      }
      if (!targetSource && selectedSource) {
        targetSource = availableSources.find(s => s.id === selectedSource.id);
      }
      if (!targetSource) {
        targetSource = availableSources[0];
      }

      selectedSource = targetSource;
      selectSource.value = selectedSource.id;
      selectSource.title = `${selectedSource.name} (${selectedSource.id.startsWith('screen') ? 'Display' : 'Window'})`;
      await attachPreviewStream(selectedSource.id);
    } catch (e) {
      console.error('Error refreshing sources:', e);
    }
  }

  function updateRdsWarningBanner(src) {
    if (!rdsSecurityWarning) return;
    if (!securityPolicy.warnOnRemoteDesktopCapture || !src || !src.name) {
      rdsSecurityWarning.classList.add('hidden');
      return;
    }
    const isRemoteOrProd = /\b(mstsc|remote desktop|área de trabalho remota|rdp|rds|citrix|vmware|produ[çc][aã]o|prod)\b/i.test(src.name);
    rdsSecurityWarning.classList.toggle('hidden', !isRemoteOrProd);
  }

  async function attachPreviewStream(sourceId) {
    try {
      const fps = parseInt(selFps?.value || appConfig.recording?.fps || '30', 10);
      if (window.qaAPI?.setActiveCaptureSource) {
        window.qaAPI.setActiveCaptureSource(sourceId).catch(() => {});
      }
      updateRdsWarningBanner(availableSources.find(s => s.id === sourceId) || selectedSource);
      const isWindowSource = currentMode !== 'rectangle' && typeof sourceId === 'string' && sourceId.startsWith('window:');
      if (window.qaAPI && window.qaAPI.trackWindowSource) {
        window.qaAPI.trackWindowSource(isWindowSource ? sourceId : null);
      }
      if (!isWindowSource && captureEngine.cursorRenderer) {
        captureEngine.cursorRenderer.setWindowBounds(null);
      }
      const stream = await captureEngine.initializeSourceStream(sourceId, currentMode, { fps });
      livePreview.srcObject = stream;
      previewPlaceholder.style.display = 'none';

      livePreview.onloadedmetadata = () => {
        previewResolution.textContent = `${livePreview.videoWidth} × ${livePreview.videoHeight}`;
      };
      updateAudioMeterPreview();
    } catch (err) {
      console.warn('Could not attach preview stream:', err);
      previewPlaceholder.style.display = 'flex';
    }
  }

  selectSource.addEventListener('change', async (e) => {
    const src = availableSources.find(s => s.id === e.target.value);
    if (src) {
      selectedSource = src;
      selectSource.title = `${src.name} (${src.id.startsWith('screen') ? 'Display' : 'Window'})`;
      await attachPreviewStream(src.id);
    }
  });

  btnRefreshSources.addEventListener('click', refreshSources);

  if (window.qaAPI) {
    if (window.qaAPI.onCursorEvent) {
      window.qaAPI.onCursorEvent((evt) => {
        if (captureEngine.cursorRenderer) {
          captureEngine.cursorRenderer.pushEvent(evt);
        }
      });
    }
    if (window.qaAPI.onCursorConfig) {
      window.qaAPI.onCursorConfig((cfg) => {
        if (captureEngine.cursorRenderer) {
          captureEngine.cursorRenderer.setConfig(cfg);
        }
      });
    }
    if (window.qaAPI.onWindowBounds) {
      window.qaAPI.onWindowBounds((bounds) => {
        if (captureEngine.cursorRenderer) {
          captureEngine.cursorRenderer.setWindowBounds(bounds);
        }
      });
    }
  }

  // Render live cursor/click effects over the Application Window preview
  const previewCursorCanvas = document.getElementById('previewCursorCanvas');
  if (previewCursorCanvas) {
    const pCtx = previewCursorCanvas.getContext('2d');
    const renderPreviewCursor = (now) => {
      const cw = previewCursorCanvas.clientWidth;
      const ch = previewCursorCanvas.clientHeight;
      if (cw > 0 && ch > 0) {
        if (previewCursorCanvas.width !== cw || previewCursorCanvas.height !== ch) {
          previewCursorCanvas.width = cw;
          previewCursorCanvas.height = ch;
        }
        pCtx.clearRect(0, 0, cw, ch);

        const isWindowSource = currentMode !== 'rectangle' && selectedSource && typeof selectedSource.id === 'string' && selectedSource.id.startsWith('window:');
        if (
          isWindowSource &&
          captureEngine.cursorRenderer &&
          livePreview &&
          livePreview.videoWidth > 0 &&
          livePreview.videoHeight > 0
        ) {
          const vw = livePreview.videoWidth;
          const vh = livePreview.videoHeight;
          const scale = Math.min(cw / vw, ch / vh);
          const rw = vw * scale;
          const rh = vh * scale;
          const rx = (cw - rw) / 2;
          const ry = (ch - rh) / 2;
          captureEngine.cursorRenderer.render(pCtx, { x: rx, y: ry, width: rw, height: rh }, now);
        }
      }
      requestAnimationFrame(renderPreviewCursor);
    };
    requestAnimationFrame(renderPreviewCursor);
  }

  // Listen for Selection Overlay bounds changes
  if (window.qaAPI && window.qaAPI.onBoundsChange) {
    window.qaAPI.onBoundsChange(async (bounds) => {
      captureEngine.setTargetBounds(bounds);
      if (currentMode === 'rectangle' && !captureEngine.isRecording && bounds && bounds.sourceId) {
        if (!selectedSource || selectedSource.id !== bounds.sourceId) {
          const match = availableSources.find(s => s.id === bounds.sourceId || (bounds.displayId && s.display_id === String(bounds.displayId)));
          if (match) {
            selectedSource = match;
            if (selectSource) {
              selectSource.value = match.id;
            }
            await attachPreviewStream(match.id);
          }
        }
      }
    });
  }

  // REC / Stop Action (guarded: F12, buttons, mini controller and overlay can all trigger it)
  let recordToggleBusy = false;
  async function toggleRecord() {
    if (recordToggleBusy) {
      console.warn('toggleRecord ignored: start/stop already in progress');
      return;
    }
    recordToggleBusy = true;
    try {
      await toggleRecordInner();
    } finally {
      recordToggleBusy = false;
    }
  }

  async function toggleRecordInner() {
    if (!captureEngine.isRecording) {
      // START RECORDING
      try {
        // Read directly from saved config / inputs
        const currentSavedConfig = await window.qaAPI.getConfig();
        const format = (selFormat?.value || currentSavedConfig.recording?.format || 'mp4').toLowerCase();
        const fps = parseInt(selFps?.value || currentSavedConfig.recording?.fps || '60', 10);
        const videoBitrate = parseInt(selBitrate?.value || currentSavedConfig.recording?.videoBitrate || '8000000', 10);
        const includeMic = chkMicAudio ? chkMicAudio.checked : (currentSavedConfig.recording?.includeMicrophone ?? true);
        const includeSystem = chkSysAudio ? chkSysAudio.checked : (currentSavedConfig.recording?.includeSystemAudio ?? true);
        const selectedMicId = selMicDevice?.value || currentSavedConfig.recording?.selectedAudioInput || 'default';
        const shouldGenCaptions = chkGenerateCaptions ? chkGenerateCaptions.checked : (currentSavedConfig.recording?.generateCaptions ?? true);
        const shouldHide = chkHideDuringRecording ? chkHideDuringRecording.checked : (currentSavedConfig.recording?.hideDuringRecording ?? false);

        // Ensure rectangle mode bounds and monitor source are fresh and synchronous before recording begins
        if (currentMode === 'rectangle' && window.qaAPI?.getSelectionBounds) {
          try {
            const liveBounds = await window.qaAPI.getSelectionBounds();
            if (liveBounds) {
              captureEngine.setTargetBounds(liveBounds);
              if (liveBounds.sourceId && (!selectedSource || selectedSource.id !== liveBounds.sourceId)) {
                const match = availableSources.find(s => s.id === liveBounds.sourceId || (liveBounds.displayId && s.display_id === String(liveBounds.displayId)));
                if (match) {
                  selectedSource = match;
                  if (selectSource) {
                    selectSource.value = match.id;
                  }
                }
              }
            }
          } catch (e) {
            console.warn('Failed to query live selection bounds:', e);
          }
        }

        if (!selectedSource && currentMode !== 'audio') {
          await refreshSources();
        }

        // Stop idle preview before starting recording
        audioMeter.stopPreview();

        // Re-initialize source stream to guarantee exact target FPS and constraints
        if (selectedSource && currentMode !== 'audio') {
          await captureEngine.initializeSourceStream(selectedSource.id, currentMode, { fps, includeSystem });
          if (livePreview) {
            livePreview.srcObject = captureEngine.activeStream;
          }
        }

        syncLiveCursorConfig();

        // Hide program before recording begins if enabled so frontend window is never captured in initial frames
        if (shouldHide) {
          await window.qaAPI.setProgramHiddenState(true, { mode: currentMode });
          await new Promise(r => setTimeout(r, 40));
        }

        await captureEngine.startRecording({
          format,
          fps,
          videoBitrate,
          includeMic,
          includeSystem,
          selectedMicId,
          mode: currentMode,
          targetBounds: captureEngine.targetBounds,
          clickEffect: chkClickEffect?.checked ?? true,
          pointerLocator: chkPointerLocator?.checked ?? true,
          cursorHighlight: chkCursorHighlight?.checked ?? true,
          cursorHighlightColor: cursorHighlightColor?.value || '#FFE600',
          cursorHighlightSize: parseInt(cursorHighlightSize?.value || '40', 10)
        }, ({ timecode, sizeMB }) => {
          displayTimecode.textContent = timecode;
          displayFileSize.textContent = `${sizeMB} MB`;
          window.qaAPI.broadcastTick({ timecode, isRecording: true });
        });

        // Start speech captions with active mic stream and defect context
        if (shouldGenCaptions && includeMic && securityPolicy.allowCloudSpeechRecognition) {
          const micAudioStream = captureEngine.micStream || (currentMode === 'audio' ? captureEngine.activeStream : null);
          const defectCtx = window.BugReportGenerator ? window.BugReportGenerator.getFormData() : {};
          captionGenerator.start(i18n.getLanguage(), micAudioStream, defectCtx, {
            allowCloudSpeechRecognition: securityPolicy.allowCloudSpeechRecognition
          });
        }

        // Broadcast recording state to overlays
        window.qaAPI.broadcastState({ isRecording: true, isPaused: false });

        // Update UI
        btnRec.classList.add('recording');
        recBtnLabel.textContent = i18n.t('stopLabel');
        btnPause.disabled = false;
        statusBadge.className = 'status-badge status-recording';
        statusText.textContent = i18n.t('statusRecording');
      } catch (err) {
        console.error('Failed to start recording:', err);
        if (shouldHide) {
          try { await window.qaAPI.setProgramHiddenState(false, { mode: currentMode }); } catch (_) {}
        }
        alert('Could not start recording: ' + err.message);
      }
    } else {
      // STOP RECORDING
      try {
        statusText.textContent = i18n.t('statusFinalizing');

        // Check current state for each of the 3 independent options
        const currentConfig = await window.qaAPI.getConfig();
        const captionsEnabled = chkGenerateCaptions ? chkGenerateCaptions.checked : (currentConfig.recording?.generateCaptions !== false && currentConfig.qa?.generateCaptions !== false);
        const autoReportEnabled = chkAutoDefectReport ? chkAutoDefectReport.checked : (currentConfig.qa?.autoGenerateBugReport !== false);
        const telemetryEnabled = chkIncludeTelemetry ? chkIncludeTelemetry.checked : (currentConfig.qa?.includeSystemSpecs !== false && currentConfig.qa?.includeTelemetry !== false);

        if (captionGenerator.isListening) {
          captionGenerator.stop();
        }

        // 1. Complete video capture and generation first
        const result = await captureEngine.stopRecording();

        // 2. Post-video generation transcription:
        // Captures audio from the generated video and transcribes it according to the language set in the interface.
        let vttContent = '';
        let srtContent = '';
        let captionsText = '';

        if (captionsEnabled && securityPolicy.allowCloudSpeechRecognition && result) {
          const selectedLang = selLanguage ? selLanguage.value : (i18n.getLanguage() || 'en');
          const defectCtx = window.BugReportGenerator ? window.BugReportGenerator.getFormData() : {};
          if (captionGenerator.captions.length === 0) {
            await captionGenerator.transcribeVideoAudio(result, selectedLang, defectCtx);
          }
          vttContent = captionGenerator.toVtt();
          srtContent = captionGenerator.toSrt();
          captionsText = captionGenerator.getText();
        }

        // Restore main program if it was hidden
        await window.qaAPI.setProgramHiddenState(false, { mode: currentMode });

        if (result && result.arrayBuffer) {
          const defectData = window.BugReportGenerator ? window.BugReportGenerator.getFormData() : {};
          defectData.generateCaptions = captionsEnabled && securityPolicy.allowCloudSpeechRecognition;
          defectData.autoGenerateBugReport = autoReportEnabled;
          defectData.includeTelemetry = telemetryEnabled;
          defectData.includeMachineIdentity = Boolean(currentConfig.qa?.includeMachineIdentity) && !securityPolicy.isCorporate;
          defectData.captionsText = captionsText;
          defectData.vttContent = vttContent;
          defectData.srtContent = srtContent;

          // Output extension strictly reflecting saved choice
          const activeExtension = result.extension || (selFormat?.value || 'mp4');

          const saveRes = await window.qaAPI.saveRecordingBuffer({
            arrayBuffer: result.arrayBuffer,
            extension: activeExtension,
            defectData
          });

          if (saveRes.success) {
            statusBadge.className = 'status-badge status-ready';
            statusText.textContent = i18n.t('statusSaved');
            displayTimecode.textContent = '00:00:00';
            displayFileSize.textContent = '0.00 MB';
            setTimeout(() => {
              statusText.textContent = i18n.t('statusReady');
            }, 3000);
            loadRecordingsLibrary();
          }
        }

        // Broadcast stop to overlay
        window.qaAPI.broadcastState({ isRecording: false, isPaused: false });

        btnRec.classList.remove('recording');
        recBtnLabel.textContent = i18n.t('recLabel');
        btnPause.disabled = true;
        if (btnToggleDrawing) {
          btnToggleDrawing.disabled = false;
          btnToggleDrawing.classList.remove('disabled-during-rec');
          btnToggleDrawing.title = i18n.t('ttToggleDrawing');
        }
        updateAudioMeterPreview();
      } catch (err) {
        console.error('Error stopping recording:', err);
        try { await window.qaAPI.setProgramHiddenState(false, { mode: currentMode }); } catch (_) {}
      }
    }
  }

  btnRec.addEventListener('click', toggleRecord);

  // Pause / Resume
  btnPause.addEventListener('click', () => {
    if (!captureEngine.isRecording) return;

    if (!captureEngine.isPaused) {
      captureEngine.pauseRecording();
      statusBadge.className = 'status-badge status-paused';
      statusText.textContent = i18n.t('statusPaused');
      btnPause.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
      window.qaAPI.broadcastState({ isRecording: true, isPaused: true });
    } else {
      captureEngine.resumeRecording();
      statusBadge.className = 'status-badge status-recording';
      statusText.textContent = i18n.t('statusRecording');
      btnPause.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
      window.qaAPI.broadcastState({ isRecording: true, isPaused: false });
    }
  });

  // Screenshot Action
  btnScreenshot.addEventListener('click', async () => {
    try {
      if (currentMode === 'rectangle' && window.qaAPI?.getSelectionBounds) {
        try {
          const liveBounds = await window.qaAPI.getSelectionBounds();
          if (liveBounds) {
            captureEngine.setTargetBounds(liveBounds);
            if (liveBounds.sourceId && (!selectedSource || selectedSource.id !== liveBounds.sourceId)) {
              const match = availableSources.find(s => s.id === liveBounds.sourceId || (liveBounds.displayId && s.display_id === String(liveBounds.displayId)));
              if (match) {
                selectedSource = match;
                if (selectSource) {
                  selectSource.value = match.id;
                }
                await attachPreviewStream(match.id);
              }
            }
          }
        } catch (_) {}
      }
      const dataUrl = await captureEngine.captureScreenshot(livePreview, currentMode);
      const currentConfig = await window.qaAPI.getConfig();
      const defectData = window.BugReportGenerator ? window.BugReportGenerator.getFormData() : {};
      defectData.autoGenerateBugReport = chkAutoDefectReport ? chkAutoDefectReport.checked : (currentConfig.qa?.autoGenerateBugReport !== false);
      defectData.includeTelemetry = chkIncludeTelemetry ? chkIncludeTelemetry.checked : (currentConfig.qa?.includeSystemSpecs !== false && currentConfig.qa?.includeTelemetry !== false);
      defectData.generateCaptions = false;
      const res = await window.qaAPI.saveScreenshotBuffer({ dataUrl, defectData });
      if (res.success) {
        statusText.textContent = i18n.t('statusScreenshot');
        setTimeout(() => {
          statusText.textContent = captureEngine.isRecording ? i18n.t('statusRecording') : i18n.t('statusReady');
        }, 2000);
        loadRecordingsLibrary();
      }
    } catch (e) {
      console.warn('Screenshot failed:', e);
      alert('Screenshot failed: ' + e.message);
    }
  });

  // Folder Openers
  btnOpenFolder.addEventListener('click', () => window.qaAPI.openOutputFolder());
  btnOpenLibraryFolder?.addEventListener('click', () => window.qaAPI.openOutputFolder());

  // Drawing Overlay Trigger (allowed before and during recording)
  btnToggleDrawing.addEventListener('click', () => {
    window.qaAPI.toggleDrawingOverlay();
  });

  // Hotkey & Overlay Handlers
  window.qaAPI?.onHotkeyTrigger?.((action) => {
    if (action === 'recordStop') toggleRecord();
    else if (action === 'pauseResume') btnPause.click();
    else if (action === 'screenshot') btnScreenshot.click();
  });

  window.qaAPI?.onOverlayAction?.((action) => {
    if (action === 'recordStop' || action === 'stop') toggleRecord();
    else if (action === 'pauseResume') btnPause.click();
    else if (action === 'screenshot') btnScreenshot.click();
  });

  // Library Loader: Launches default application on Open, highlights in Explorer on Show, and deletes safely
  async function loadRecordingsLibrary() {
    if (!recordingsList) return;
    try {
      const items = (window.qaAPI && window.qaAPI.getRecordings) ? await window.qaAPI.getRecordings() : [];
      currentRecordings = items || [];

      if (currentRecordings.length === 0) {
        recordingsList.innerHTML = `
          <div class="empty-state">
            <p>${i18n.t('emptyLibraryTitle')}</p>
            <p class="sub">${i18n.t('emptyLibrarySub')}</p>
          </div>
        `;
        return;
      }

      recordingsList.innerHTML = currentRecordings.map((item, idx) => {
        let badgeClass = 'badge-video';
        if (['png', 'jpg'].includes(item.type)) badgeClass = 'badge-image';
        else if (['md', 'json'].includes(item.type)) badgeClass = 'badge-doc';
        else if (['vtt', 'srt'].includes(item.type)) badgeClass = 'badge-sub';

        const sizeMB = (item.size / (1024 * 1024)).toFixed(2);
        const dateStr = new Date(item.created).toLocaleString();

        return `
          <div class="recording-item">
            <div class="item-left">
              <span class="item-badge ${badgeClass}">${item.type}</span>
              <div>
                <div class="item-name">${item.filename}</div>
                <div class="item-meta">${item.folder ? `<span style="color: #60a5fa; font-weight: 500; margin-right: 6px;">📁 ${item.folder}</span>• ` : ''}${sizeMB} MB • ${dateStr}</div>
              </div>
            </div>
            <div class="item-actions">
              <button class="small-btn btn-open-file" data-index="${idx}" title="${i18n.t('ttOpenDefault')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                <span>${i18n.t('btnOpen')}</span>
              </button>
              <button class="small-btn btn-reveal-file" data-index="${idx}" title="${i18n.t('ttShowFolder')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                <span>${i18n.t('btnShow')}</span>
              </button>
              <button class="small-btn btn-rename-file rename-action-btn" data-index="${idx}" title="${i18n.t('ttRenameFile')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                <span>${i18n.t('btnRename')}</span>
              </button>
              ${securityPolicy.allowGoogleDrive ? `
              <button class="small-btn btn-share-file share-action-btn" data-index="${idx}" title="${i18n.t('ttShareFile')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                <span>${i18n.t('btnShare')}</span>
              </button>
              ` : `
              <button class="small-btn btn-export-zip share-action-btn" data-index="${idx}" title="${i18n.t('ttExportZip')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                <span>${i18n.t('btnExportZip')}</span>
              </button>
              `}
              <button class="small-btn btn-delete-file delete-action-btn" data-index="${idx}" title="${i18n.t('ttDeleteFile')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                <span>${i18n.t('btnDelete')}</span>
              </button>
            </div>
          </div>
        `;
      }).join('');

      // Open button: Launches system default application
      document.querySelectorAll('.btn-open-file').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          const item = currentRecordings[idx];
          if (item && item.path) {
            const res = await window.qaAPI.openFile(item.path);
            if (res && res.error) {
              alert('Could not open file: ' + res.error);
            }
          }
        });
      });

      // Show in destination folder button
      document.querySelectorAll('.btn-reveal-file').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          const item = currentRecordings[idx];
          if (item && item.path) {
            window.qaAPI.showInFolder(item.path);
          }
        });
      });

      // Rename button: Opens Rename Modal
      document.querySelectorAll('.btn-rename-file').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          const item = currentRecordings[idx];
          if (item && item.path) {
            openRenameModal(item);
          }
        });
      });

      // Share button: Uploads to Google Drive, generates shareable link, shows modal with Copy URL button
      document.querySelectorAll('.btn-share-file').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          const item = currentRecordings[idx];
          if (item && item.path) {
            handleShareRecording(item);
          }
        });
      });

      // Export local Evidence Package (.zip) for Corporate SI edition
      document.querySelectorAll('.btn-export-zip').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          const item = currentRecordings[idx];
          if (item && item.path && window.qaAPI?.exportEvidenceZip) {
            const res = await window.qaAPI.exportEvidenceZip(item.path);
            if (res && res.success) {
              loadRecordingsLibrary();
            } else {
              alert('Erro ao exportar pacote ZIP: ' + ((res && res.error) || 'Erro desconhecido'));
            }
          }
        });
      });

      // Delete button
      document.querySelectorAll('.btn-delete-file').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          const item = currentRecordings[idx];
          if (item && item.path) {
            if (confirm(i18n.t('confirmDelete'))) {
              const res = await window.qaAPI.deleteRecording(item.path);
              if (res.success) {
                loadRecordingsLibrary();
              } else {
                alert('Error deleting recording: ' + res.error);
              }
            }
          }
        });
      });
    } catch (err) {
      console.error('Error loading library:', err);
    }
  }

  btnRefreshLibrary?.addEventListener('click', loadRecordingsLibrary);

  // ==========================================
  // GOOGLE DRIVE INTEGRATION & SHARE MODAL
  // ==========================================
  const gdriveStatusBadge = document.getElementById('gdriveStatusBadge');
  const btnOpenConnectDrive = document.getElementById('btnOpenConnectDrive');
  const btnDisconnectDrive = document.getElementById('btnDisconnectDrive');
  const gdriveAccountInfo = document.getElementById('gdriveAccountInfo');
  const gdriveAccountEmail = document.getElementById('gdriveAccountEmail');

  const modalShareDrive = document.getElementById('modalShareDrive');
  const btnCloseShareModalX = document.getElementById('btnCloseShareModalX');
  const btnCloseShareModal = document.getElementById('btnCloseShareModal');
  const shareTargetFileName = document.getElementById('shareTargetFileName');
  const shareTargetFileSize = document.getElementById('shareTargetFileSize');
  const shareStateUploading = document.getElementById('shareStateUploading');
  const shareStateSuccess = document.getElementById('shareStateSuccess');
  const shareStateError = document.getElementById('shareStateError');
  const shareUrlInput = document.getElementById('shareUrlInput');
  const btnCopyShareUrl = document.getElementById('btnCopyShareUrl');
  const copyBtnText = document.getElementById('copyBtnText');
  const btnOpenShareBrowser = document.getElementById('btnOpenShareBrowser');
  const shareErrorMessage = document.getElementById('shareErrorMessage');

  const modalConnectDrive = document.getElementById('modalConnectDrive');
  const btnCloseConnectModalX = document.getElementById('btnCloseConnectModalX');
  const btnCloseConnectModal = document.getElementById('btnCloseConnectModal');
  const btnContinueWithGoogle = document.getElementById('btnContinueWithGoogle');
  const btnOpenPlayground = document.getElementById('btnOpenPlayground');
  const inputDriveToken = document.getElementById('inputDriveToken');
  const btnSubmitDriveToken = document.getElementById('btnSubmitDriveToken');
  const btnDemoQuickConnect = document.getElementById('btnDemoQuickConnect');
  const connectErrorMessage = document.getElementById('connectErrorMessage');

  let pendingShareItem = null;

  async function updateGDriveStatusUI() {
    try {
      const status = (window.qaAPI && window.qaAPI.gdriveGetStatus) ? await window.qaAPI.gdriveGetStatus() : null;
      if (status && status.connected) {
        if (gdriveStatusBadge) {
          gdriveStatusBadge.className = 'status-badge status-connected';
          gdriveStatusBadge.textContent = i18n.t('gdriveStatusConnected');
        }
        if (gdriveAccountEmail) gdriveAccountEmail.textContent = status.email || 'Connected';
        if (gdriveAccountInfo) gdriveAccountInfo.classList.remove('hidden');
        if (btnDisconnectDrive) btnDisconnectDrive.classList.remove('hidden');
        if (btnOpenConnectDrive) btnOpenConnectDrive.classList.add('hidden');
      } else {
        if (gdriveStatusBadge) {
          gdriveStatusBadge.className = 'status-badge status-disconnected';
          gdriveStatusBadge.textContent = i18n.t('gdriveStatusDisconnected');
        }
        if (gdriveAccountInfo) gdriveAccountInfo.classList.add('hidden');
        if (btnDisconnectDrive) btnDisconnectDrive.classList.add('hidden');
        if (btnOpenConnectDrive) btnOpenConnectDrive.classList.remove('hidden');
      }
    } catch (e) {
      console.warn('Error updating Google Drive status UI:', e);
    }
  }

  function openConnectModal(pendingItem = null) {
    pendingShareItem = pendingItem;
    if (inputDriveToken) inputDriveToken.value = '';
    if (connectErrorMessage) {
      connectErrorMessage.classList.add('hidden');
      connectErrorMessage.textContent = '';
    }
    modalConnectDrive?.classList.add('active');
  }

  function closeConnectModal() {
    modalConnectDrive?.classList.remove('active');
  }

  function openShareModal(item) {
    if (shareTargetFileName) shareTargetFileName.textContent = item.filename;
    const sizeMB = (item.size / (1024 * 1024)).toFixed(2);
    if (shareTargetFileSize) shareTargetFileSize.textContent = `${sizeMB} MB`;

    shareStateUploading?.classList.remove('hidden');
    shareStateSuccess?.classList.add('hidden');
    shareStateError?.classList.add('hidden');
    btnOpenShareBrowser?.classList.add('hidden');
    if (shareUrlInput) shareUrlInput.value = '';

    btnCopyShareUrl?.classList.remove('copied');
    if (copyBtnText) copyBtnText.textContent = i18n.t('btnCopyUrl');

    modalShareDrive?.classList.add('active');
  }

  function closeShareModal() {
    modalShareDrive?.classList.remove('active');
  }

  async function handleShareRecording(item) {
    const status = await window.qaAPI.gdriveGetStatus();
    if (!status || !status.connected) {
      openConnectModal(item);
    } else {
      await executeShareUpload(item);
    }
  }

  async function executeShareUpload(item) {
    openShareModal(item);
    try {
      const makePublic = Boolean(chkGdrivePublicLink?.checked);
      const res = await window.qaAPI.gdriveUploadAndShare(item.path, { makePublic });
      if (res && res.success && res.shareUrl) {
        shareStateUploading?.classList.add('hidden');
        shareStateSuccess?.classList.remove('hidden');
        if (shareUrlInput) shareUrlInput.value = res.shareUrl;

        if (btnOpenShareBrowser) {
          btnOpenShareBrowser.classList.remove('hidden');
          btnOpenShareBrowser.onclick = () => {
            window.qaAPI.openExternalUrl(res.shareUrl);
          };
        }

        if (btnCopyShareUrl) {
          btnCopyShareUrl.onclick = async () => {
            try {
              await navigator.clipboard.writeText(res.shareUrl);
              btnCopyShareUrl.classList.add('copied');
              if (copyBtnText) copyBtnText.textContent = i18n.t('urlCopied');
              setTimeout(() => {
                btnCopyShareUrl.classList.remove('copied');
                if (copyBtnText) copyBtnText.textContent = i18n.t('btnCopyUrl');
              }, 2500);
            } catch (clipErr) {
              shareUrlInput.select();
              document.execCommand('copy');
              btnCopyShareUrl.classList.add('copied');
              if (copyBtnText) copyBtnText.textContent = i18n.t('urlCopied');
              setTimeout(() => {
                btnCopyShareUrl.classList.remove('copied');
                if (copyBtnText) copyBtnText.textContent = i18n.t('btnCopyUrl');
              }, 2500);
            }
          };
        }
      } else {
        shareStateUploading?.classList.add('hidden');
        shareStateError?.classList.remove('hidden');
        if (shareErrorMessage) {
          shareErrorMessage.textContent = (res && res.error) || 'Failed to upload to Google Drive.';
        }
      }
    } catch (err) {
      shareStateUploading?.classList.add('hidden');
      shareStateError?.classList.remove('hidden');
      if (shareErrorMessage) {
        shareErrorMessage.textContent = err.message || 'Network error during upload.';
      }
    }
  }

  // Connect modal buttons
  btnOpenConnectDrive?.addEventListener('click', () => openConnectModal());
  btnCloseConnectModal?.addEventListener('click', closeConnectModal);
  btnCloseConnectModalX?.addEventListener('click', closeConnectModal);

  // Rename File Modal
  const modalRenameFile = document.getElementById('modalRenameFile');
  const inputRenameFile = document.getElementById('inputRenameFile');
  const renameFileExt = document.getElementById('renameFileExt');
  const renameErrorMessage = document.getElementById('renameErrorMessage');
  const btnConfirmRename = document.getElementById('btnConfirmRename');
  const btnCancelRename = document.getElementById('btnCancelRename');
  const btnCloseRenameModalX = document.getElementById('btnCloseRenameModalX');
  let renameTargetItem = null;

  function openRenameModal(item) {
    renameTargetItem = item;
    if (renameErrorMessage) renameErrorMessage.classList.add('hidden');
    const dotIdx = item.filename.lastIndexOf('.');
    const baseName = dotIdx > 0 ? item.filename.slice(0, dotIdx) : item.filename;
    const ext = dotIdx > 0 ? item.filename.slice(dotIdx) : '';
    if (inputRenameFile) inputRenameFile.value = baseName;
    if (renameFileExt) renameFileExt.textContent = ext;
    modalRenameFile?.classList.add('active');
    setTimeout(() => {
      inputRenameFile?.focus();
      inputRenameFile?.select();
    }, 30);
  }

  function closeRenameModal() {
    modalRenameFile?.classList.remove('active');
    renameTargetItem = null;
  }

  async function submitRename() {
    if (!renameTargetItem) return;
    const newName = inputRenameFile ? inputRenameFile.value.trim() : '';
    if (!newName) {
      if (renameErrorMessage) {
        renameErrorMessage.textContent = i18n.t('errRenameEmpty');
        renameErrorMessage.classList.remove('hidden');
      }
      return;
    }
    if (btnConfirmRename) btnConfirmRename.disabled = true;
    try {
      const res = await window.qaAPI.renameRecording(renameTargetItem.path, newName);
      if (res && res.success) {
        closeRenameModal();
        await loadRecordingsLibrary();
      } else if (renameErrorMessage) {
        renameErrorMessage.textContent = (res && res.error) || 'Failed to rename file.';
        renameErrorMessage.classList.remove('hidden');
      }
    } catch (err) {
      if (renameErrorMessage) {
        renameErrorMessage.textContent = err.message || 'Failed to rename file.';
        renameErrorMessage.classList.remove('hidden');
      }
    } finally {
      if (btnConfirmRename) btnConfirmRename.disabled = false;
    }
  }

  btnConfirmRename?.addEventListener('click', submitRename);
  btnCancelRename?.addEventListener('click', closeRenameModal);
  btnCloseRenameModalX?.addEventListener('click', closeRenameModal);
  modalRenameFile?.addEventListener('click', (e) => {
    if (e.target === modalRenameFile) closeRenameModal();
  });
  inputRenameFile?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitRename();
    } else if (e.key === 'Escape') {
      closeRenameModal();
    }
  });

  // Continue with Google (Direct Browser OAuth Loopback + Persistent Token)
  const oauthConfigDetails = document.getElementById('oauthConfigDetails');
  const inputGoogleClientId = document.getElementById('inputGoogleClientId');
  const inputGoogleClientSecret = document.getElementById('inputGoogleClientSecret');

  btnContinueWithGoogle?.addEventListener('click', async () => {
    if (connectErrorMessage) connectErrorMessage.classList.add('hidden');
    btnContinueWithGoogle.disabled = true;
    const origText = btnContinueWithGoogle.querySelector('span')?.textContent;
    if (btnContinueWithGoogle.querySelector('span')) {
      btnContinueWithGoogle.querySelector('span').textContent = 'Aguardando login no navegador...';
    }

    try {
      const clientId = inputGoogleClientId ? inputGoogleClientId.value.trim() : '';
      const clientSecret = inputGoogleClientSecret ? inputGoogleClientSecret.value.trim() : '';
      const res = await window.qaAPI.gdriveStartOAuth({ clientId, clientSecret });

      if (res && res.success) {
        closeConnectModal();
        await updateGDriveStatusUI();
        if (pendingShareItem) {
          const item = pendingShareItem;
          pendingShareItem = null;
          await executeShareUpload(item);
        }
      } else {
        if (res && res.needsClientId && oauthConfigDetails) {
          oauthConfigDetails.open = true;
          inputGoogleClientId?.focus();
        }
        if (connectErrorMessage) {
          connectErrorMessage.textContent = (res && res.error) || 'Falha na autenticação com o Google.';
          connectErrorMessage.classList.remove('hidden');
        }
      }
    } catch (err) {
      if (connectErrorMessage) {
        connectErrorMessage.textContent = err.message || 'Erro ao iniciar login com o Google.';
        connectErrorMessage.classList.remove('hidden');
      }
    } finally {
      btnContinueWithGoogle.disabled = false;
      if (origText && btnContinueWithGoogle.querySelector('span')) {
        btnContinueWithGoogle.querySelector('span').textContent = origText;
      }
    }
  });

  btnOpenPlayground?.addEventListener('click', async () => {
    const playgroundUrl = 'https://developers.google.com/oauthplayground/#step1&scopes=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fdrive.file';
    try {
      const res = await window.qaAPI.openExternalUrl(playgroundUrl);
      if (res && res.success === false && connectErrorMessage) {
        connectErrorMessage.textContent = res.error || 'Não foi possível abrir o navegador padrão.';
        connectErrorMessage.classList.remove('hidden');
      } else if (inputDriveToken) {
        inputDriveToken.focus();
      }
    } catch (err) {
      if (connectErrorMessage) {
        connectErrorMessage.textContent = err.message || 'Erro ao abrir o navegador padrão.';
        connectErrorMessage.classList.remove('hidden');
      }
    }
  });

  btnSubmitDriveToken?.addEventListener('click', async () => {
    const token = inputDriveToken ? inputDriveToken.value.trim() : '';
    if (!token) {
      if (connectErrorMessage) {
        connectErrorMessage.textContent = 'Please enter an access token or type "demo".';
        connectErrorMessage.classList.remove('hidden');
      }
      return;
    }

    btnSubmitDriveToken.disabled = true;
    try {
      const res = await window.qaAPI.gdriveConnectWithToken({ accessToken: token });
      if (res && res.success) {
        closeConnectModal();
        await updateGDriveStatusUI();
        if (pendingShareItem) {
          const item = pendingShareItem;
          pendingShareItem = null;
          await executeShareUpload(item);
        }
      } else {
        if (connectErrorMessage) {
          connectErrorMessage.textContent = res.error || 'Connection failed.';
          connectErrorMessage.classList.remove('hidden');
        }
      }
    } catch (err) {
      if (connectErrorMessage) {
        connectErrorMessage.textContent = err.message || 'Error connecting to Google.';
        connectErrorMessage.classList.remove('hidden');
      }
    } finally {
      btnSubmitDriveToken.disabled = false;
    }
  });

  btnDemoQuickConnect?.addEventListener('click', async () => {
    btnDemoQuickConnect.disabled = true;
    try {
      const res = await window.qaAPI.gdriveConnectWithToken({ accessToken: 'demo' });
      if (res && res.success) {
        closeConnectModal();
        await updateGDriveStatusUI();
        if (pendingShareItem) {
          const item = pendingShareItem;
          pendingShareItem = null;
          await executeShareUpload(item);
        }
      }
    } catch (e) {
      console.warn('Demo connect error:', e);
    } finally {
      btnDemoQuickConnect.disabled = false;
    }
  });

  btnDisconnectDrive?.addEventListener('click', async () => {
    if (confirm('Disconnect Google Drive account?')) {
      await window.qaAPI.gdriveDisconnect();
      await updateGDriveStatusUI();
    }
  });

  // Share modal buttons
  btnCloseShareModal?.addEventListener('click', closeShareModal);
  btnCloseShareModalX?.addEventListener('click', closeShareModal);

  // Close modals when clicking backdrop
  modalShareDrive?.addEventListener('click', (e) => {
    if (e.target === modalShareDrive) closeShareModal();
  });
  modalConnectDrive?.addEventListener('click', (e) => {
    if (e.target === modalConnectDrive) closeConnectModal();
  });

  // Test Data Generator (Person & Company - 4Devs style)
  if (window.TestDataGenerator) {
    const tdGen = window.TestDataGenerator;
    const btnSubtabPerson = document.getElementById('btnSubtabPerson');
    const btnSubtabCompany = document.getElementById('btnSubtabCompany');
    const tdPersonControls = document.getElementById('tdPersonControls');
    const tdCompanyControls = document.getElementById('tdCompanyControls');
    const tdPersonGrid = document.getElementById('tdPersonGrid');
    const tdCompanyGrid = document.getElementById('tdCompanyGrid');
    const tdPersonState = document.getElementById('tdPersonState');
    const tdCompanyState = document.getElementById('tdCompanyState');
    const tdPersonGender = document.getElementById('tdPersonGender');
    const tdPersonAge = document.getElementById('tdPersonAge');
    const tdPersonFormatted = document.getElementById('tdPersonFormatted');
    const tdCompanyAge = document.getElementById('tdCompanyAge');
    const tdCompanyFormatted = document.getElementById('tdCompanyFormatted');

    const PERSON_FIELDS = [
      ['nome', 'Nome Completo'],
      ['cpf', 'CPF'],
      ['rg', 'RG'],
      ['data_nasc', 'Data de Nascimento'],
      ['idade', 'Idade'],
      ['sexo', 'Sexo'],
      ['signo', 'Signo'],
      ['mae', 'Nome da Mãe'],
      ['pai', 'Nome do Pai'],
      ['email', 'E-mail'],
      ['senha', 'Senha'],
      ['cep', 'CEP'],
      ['endereco', 'Endereço'],
      ['numero', 'Número'],
      ['bairro', 'Bairro'],
      ['cidade', 'Cidade'],
      ['estado', 'Estado (UF)'],
      ['telefone_fixo', 'Telefone Fixo'],
      ['celular', 'Celular'],
      ['altura', 'Altura'],
      ['peso', 'Peso'],
      ['tipo_sanguineo', 'Tipo Sanguíneo'],
      ['cor', 'Cor Favorita']
    ];

    const COMPANY_FIELDS = [
      ['nome', 'Razão Social'],
      ['nome_fantasia', 'Nome Fantasia'],
      ['cnpj', 'CNPJ'],
      ['inscricao_estadual', 'Inscrição Estadual'],
      ['data_abertura', 'Data de Abertura'],
      ['site', 'Site'],
      ['email', 'E-mail'],
      ['cep', 'CEP'],
      ['endereco', 'Endereço'],
      ['numero', 'Número'],
      ['bairro', 'Bairro'],
      ['cidade', 'Cidade'],
      ['estado', 'Estado (UF)'],
      ['telefone_fixo', 'Telefone Fixo'],
      ['celular', 'Celular']
    ];

    const populateStateSelect = (sel) => {
      if (!sel) return;
      sel.innerHTML = `<option value="random">${i18n.t('tdRandom')}</option>`;
      tdGen.STATES.forEach((st) => {
        const opt = document.createElement('option');
        opt.value = st.uf;
        opt.textContent = `${st.uf} - ${st.name}`;
        sel.appendChild(opt);
      });
    };

    populateStateSelect(tdPersonState);
    populateStateSelect(tdCompanyState);

    const copyToClipboardWithFeedback = async (text, btn) => {
      try {
        await navigator.clipboard.writeText(String(text ?? ''));
        if (btn) {
          const orig = btn.dataset.origLabel || btn.textContent;
          btn.dataset.origLabel = orig;
          btn.textContent = `✓ ${i18n.t('tdCopied')}`;
          btn.classList.add('copied');
          setTimeout(() => {
            btn.textContent = orig;
            btn.classList.remove('copied');
          }, 1400);
        }
      } catch (err) {
        console.warn('Clipboard copy failed:', err);
      }
    };

    const renderFieldGrid = (gridEl, fields, data) => {
      if (!gridEl) return;
      gridEl.innerHTML = '';
      fields.forEach(([key, label]) => {
        const val = data[key] ?? '';
        const card = document.createElement('div');
        card.className = 'testdata-field';

        const lbl = document.createElement('label');
        lbl.className = 'testdata-field-label';
        lbl.textContent = label;

        const row = document.createElement('div');
        row.className = 'testdata-field-input-row';

        const input = document.createElement('input');
        input.type = 'text';
        input.readOnly = true;
        input.className = 'testdata-field-input';
        input.value = val;
        input.addEventListener('click', () => input.select());

        const btnCopy = document.createElement('button');
        btnCopy.type = 'button';
        btnCopy.className = 'testdata-copy-btn';
        btnCopy.textContent = i18n.t('tdCopy');
        btnCopy.addEventListener('click', () => copyToClipboardWithFeedback(input.value, btnCopy));

        row.appendChild(input);
        row.appendChild(btnCopy);
        card.appendChild(lbl);
        card.appendChild(row);
        gridEl.appendChild(card);
      });
    };

    let currentPersonData = {};
    let currentCompanyData = {};

    const generateAndRenderPerson = () => {
      currentPersonData = tdGen.generatePerson({
        gender: tdPersonGender?.value || 'random',
        age: tdPersonAge?.value || 'random',
        state: tdPersonState?.value || 'random',
        formatted: tdPersonFormatted?.checked ?? true
      });
      renderFieldGrid(tdPersonGrid, PERSON_FIELDS, currentPersonData);
    };

    const generateAndRenderCompany = () => {
      currentCompanyData = tdGen.generateCompany({
        state: tdCompanyState?.value || 'random',
        age: tdCompanyAge?.value || 'random',
        formatted: tdCompanyFormatted?.checked ?? true
      });
      renderFieldGrid(tdCompanyGrid, COMPANY_FIELDS, currentCompanyData);
    };

    tdPersonState?.addEventListener('change', generateAndRenderPerson);
    tdPersonGender?.addEventListener('change', generateAndRenderPerson);
    tdPersonFormatted?.addEventListener('change', generateAndRenderPerson);
    tdCompanyState?.addEventListener('change', generateAndRenderCompany);
    tdCompanyFormatted?.addEventListener('change', generateAndRenderCompany);

    document.getElementById('btnGeneratePerson')?.addEventListener('click', generateAndRenderPerson);
    document.getElementById('btnGenerateCompany')?.addEventListener('click', generateAndRenderCompany);

    document.getElementById('btnCopyAllPersonJson')?.addEventListener('click', (e) => {
      copyToClipboardWithFeedback(JSON.stringify(currentPersonData, null, 2), e.currentTarget);
    });
    document.getElementById('btnCopyAllPersonText')?.addEventListener('click', (e) => {
      const txt = PERSON_FIELDS.map(([k, lbl]) => `${lbl}: ${currentPersonData[k] ?? ''}`).join('\n');
      copyToClipboardWithFeedback(txt, e.currentTarget);
    });
    document.getElementById('btnCopyAllCompanyJson')?.addEventListener('click', (e) => {
      copyToClipboardWithFeedback(JSON.stringify(currentCompanyData, null, 2), e.currentTarget);
    });
    document.getElementById('btnCopyAllCompanyText')?.addEventListener('click', (e) => {
      const txt = COMPANY_FIELDS.map(([k, lbl]) => `${lbl}: ${currentCompanyData[k] ?? ''}`).join('\n');
      copyToClipboardWithFeedback(txt, e.currentTarget);
    });

    generateAndRenderPerson();
    generateAndRenderCompany();
  }

  // Shared Export Helpers for Barcode & QR Code Generators
  function flashCodeGenButton(btn) {
    if (!btn) return;
    const orig = btn.dataset.origText || btn.textContent;
    btn.dataset.origText = orig;
    btn.textContent = i18n.t('cgCopied');
    btn.classList.add('copied');
    setTimeout(() => {
      btn.textContent = orig;
      btn.classList.remove('copied');
    }, 1500);
  }

  async function copyCanvasAsPng(canvas, btn) {
    if (!canvas || !canvas.width || !canvas.height) return;
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return;
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        flashCodeGenButton(btn);
      }
    } catch (err) {
      console.warn('PNG clipboard copy failed:', err);
    }
  }

  function downloadBlobOrUrl(contentOrUrl, filename, mimeType = '') {
    const isUrl = !mimeType;
    const href = isUrl
      ? contentOrUrl
      : URL.createObjectURL(new Blob([contentOrUrl], { type: mimeType }));
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (!isUrl) {
      setTimeout(() => URL.revokeObjectURL(href), 1500);
    }
  }

  // Barcode Generator (Invertexto-style QA Utility)
  if (window.BarcodeGenerator) {
    const bc = window.BarcodeGenerator;
    const bcFormat = document.getElementById('bcFormat');
    const bcValue = document.getElementById('bcValue');
    const btnBcRandom = document.getElementById('btnBcRandom');
    const bcBarWidth = document.getElementById('bcBarWidth');
    const bcBarWidthVal = document.getElementById('bcBarWidthVal');
    const bcBarHeight = document.getElementById('bcBarHeight');
    const bcBarHeightVal = document.getElementById('bcBarHeightVal');
    const bcRotation = document.getElementById('bcRotation');
    const bcCustomText = document.getElementById('bcCustomText');
    const bcFgColor = document.getElementById('bcFgColor');
    const bcBgColor = document.getElementById('bcBgColor');
    const bcShowText = document.getElementById('bcShowText');
    const bcTransparentBg = document.getElementById('bcTransparentBg');
    const bcPreviewStage = document.getElementById('bcPreviewStage');
    const bcPreviewCanvas = document.getElementById('bcPreviewCanvas');
    const bcStatusBadge = document.getElementById('bcStatusBadge');
    const bcNormalizedValue = document.getElementById('bcNormalizedValue');
    const btnBcCopyValue = document.getElementById('btnBcCopyValue');
    const btnBcCopyPng = document.getElementById('btnBcCopyPng');
    const btnBcDownloadPng = document.getElementById('btnBcDownloadPng');
    const btnBcDownloadSvg = document.getElementById('btnBcDownloadSvg');

    let lastEncodedBarcode = null;

    if (bcFormat) {
      bcFormat.innerHTML = '';
      bc.FORMATS.forEach((f) => {
        const opt = document.createElement('option');
        opt.value = f.id;
        opt.textContent = f.label;
        bcFormat.appendChild(opt);
      });
      bcFormat.value = 'EAN13';
    }

    const getBarcodeOptions = () => ({
      barWidth: parseInt(bcBarWidth?.value || '2', 10),
      barHeight: parseInt(bcBarHeight?.value || '90', 10),
      rotation: parseInt(bcRotation?.value || '0', 10),
      fgColor: bcFgColor?.value || '#000000',
      bgColor: bcBgColor?.value || '#FFFFFF',
      transparentBg: Boolean(bcTransparentBg?.checked),
      showText: bcShowText ? bcShowText.checked : true,
      customText: bcCustomText?.value || ''
    });

    const renderBarcode = () => {
      const format = bcFormat?.value || 'EAN13';
      const rawVal = bcValue?.value || '';
      const opts = getBarcodeOptions();

      if (bcBarWidthVal) bcBarWidthVal.textContent = `${opts.barWidth}px`;
      if (bcBarHeightVal) bcBarHeightVal.textContent = `${opts.barHeight}px`;
      if (bcPreviewStage) bcPreviewStage.classList.toggle('transparent-grid', opts.transparentBg);

      const encoded = bc.encode(format, rawVal);
      lastEncodedBarcode = encoded;

      if (encoded.valid) {
        bc.renderToCanvas(bcPreviewCanvas, encoded, opts);
        if (bcStatusBadge) {
          bcStatusBadge.textContent = `${i18n.t('bcValidStatus')} • ${encoded.format}`;
          bcStatusBadge.classList.remove('error');
          bcStatusBadge.classList.add('ok');
        }
        if (bcNormalizedValue) bcNormalizedValue.textContent = encoded.normalizedValue || encoded.displayValue;
      } else {
        if (bcPreviewCanvas) {
          const ctx = bcPreviewCanvas.getContext('2d');
          bcPreviewCanvas.width = 320;
          bcPreviewCanvas.height = 90;
          ctx.clearRect(0, 0, 320, 90);
        }
        if (bcStatusBadge) {
          bcStatusBadge.textContent = encoded.error || i18n.t('bcErrorEmpty');
          bcStatusBadge.classList.remove('ok');
          bcStatusBadge.classList.add('error');
        }
        if (bcNormalizedValue) bcNormalizedValue.textContent = '-';
      }
    };

    bcFormat?.addEventListener('change', () => {
      const fmtMeta = bc.FORMATS.find(f => f.id === bcFormat.value);
      const currentAttempt = bc.encode(bcFormat.value, bcValue?.value || '');
      if (!currentAttempt.valid && bcValue) {
        bcValue.value = (fmtMeta && fmtMeta.sample) || bc.generateRandomValue(bcFormat.value);
      }
      renderBarcode();
    });

    btnBcRandom?.addEventListener('click', () => {
      if (bcValue) bcValue.value = bc.generateRandomValue(bcFormat?.value || 'EAN13');
      renderBarcode();
    });

    [bcValue, bcCustomText, bcBarWidth, bcBarHeight, bcRotation, bcFgColor, bcBgColor, bcShowText, bcTransparentBg].forEach((el) => {
      el?.addEventListener('input', renderBarcode);
      el?.addEventListener('change', renderBarcode);
    });

    btnBcCopyValue?.addEventListener('click', async () => {
      if (!lastEncodedBarcode?.valid) return;
      try {
        await navigator.clipboard.writeText(lastEncodedBarcode.normalizedValue || lastEncodedBarcode.displayValue);
        flashCodeGenButton(btnBcCopyValue);
      } catch (_) {}
    });

    btnBcCopyPng?.addEventListener('click', () => {
      if (lastEncodedBarcode?.valid) copyCanvasAsPng(bcPreviewCanvas, btnBcCopyPng);
    });

    btnBcDownloadPng?.addEventListener('click', () => {
      if (!lastEncodedBarcode?.valid || !bcPreviewCanvas) return;
      const safeName = (lastEncodedBarcode.normalizedValue || 'code').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadBlobOrUrl(bcPreviewCanvas.toDataURL('image/png'), `barcode-${lastEncodedBarcode.format}-${safeName}.png`);
    });

    btnBcDownloadSvg?.addEventListener('click', () => {
      if (!lastEncodedBarcode?.valid) return;
      const svgStr = bc.renderToSvg(lastEncodedBarcode, getBarcodeOptions());
      const safeName = (lastEncodedBarcode.normalizedValue || 'code').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadBlobOrUrl(svgStr, `barcode-${lastEncodedBarcode.format}-${safeName}.svg`, 'image/svg+xml;charset=utf-8');
    });

    if (bcValue && !bcValue.value) {
      bcValue.value = '7891000315507';
    }
    renderBarcode();
  }

  // QR Code Generator (Invertexto-style QA Utility)
  if (window.QrCodeGenerator) {
    const qr = window.QrCodeGenerator;
    const qrTypeTabs = document.getElementById('qrTypeTabs');
    const qrPanels = document.querySelectorAll('.qr-panel');
    const qrText = document.getElementById('qrText');
    const qrWifiSsid = document.getElementById('qrWifiSsid');
    const qrWifiEncryption = document.getElementById('qrWifiEncryption');
    const qrWifiPassword = document.getElementById('qrWifiPassword');
    const qrWifiHidden = document.getElementById('qrWifiHidden');
    const qrPixKey = document.getElementById('qrPixKey');
    const qrPixName = document.getElementById('qrPixName');
    const qrPixCity = document.getElementById('qrPixCity');
    const qrPixAmount = document.getElementById('qrPixAmount');
    const qrPixTxid = document.getElementById('qrPixTxid');
    const qrPixDescription = document.getElementById('qrPixDescription');
    const qrVcardName = document.getElementById('qrVcardName');
    const qrVcardPhone = document.getElementById('qrVcardPhone');
    const qrVcardEmail = document.getElementById('qrVcardEmail');
    const qrVcardOrg = document.getElementById('qrVcardOrg');
    const qrVcardTitle = document.getElementById('qrVcardTitle');
    const qrVcardUrl = document.getElementById('qrVcardUrl');
    const qrVcardAddress = document.getElementById('qrVcardAddress');
    const qrWaPhone = document.getElementById('qrWaPhone');
    const qrWaMessage = document.getElementById('qrWaMessage');
    const qrEmailTo = document.getElementById('qrEmailTo');
    const qrEmailSubject = document.getElementById('qrEmailSubject');
    const qrEmailBody = document.getElementById('qrEmailBody');

    const qrSize = document.getElementById('qrSize');
    const qrSizeVal = document.getElementById('qrSizeVal');
    const qrEcc = document.getElementById('qrEcc');
    const qrMargin = document.getElementById('qrMargin');
    const qrMarginVal = document.getElementById('qrMarginVal');
    const qrCaption = document.getElementById('qrCaption');
    const qrFgColor = document.getElementById('qrFgColor');
    const qrBgColor = document.getElementById('qrBgColor');
    const qrTransparentBg = document.getElementById('qrTransparentBg');
    const qrPreviewStage = document.getElementById('qrPreviewStage');
    const qrPreviewCanvas = document.getElementById('qrPreviewCanvas');
    const qrMetaBadge = document.getElementById('qrMetaBadge');
    const qrPayloadPreview = document.getElementById('qrPayloadPreview');
    const btnQrCopyPayload = document.getElementById('btnQrCopyPayload');
    const btnQrCopyPng = document.getElementById('btnQrCopyPng');
    const btnQrDownloadPng = document.getElementById('btnQrDownloadPng');
    const btnQrDownloadSvg = document.getElementById('btnQrDownloadSvg');

    let activeQrType = 'text';
    let lastQrMatrix = null;
    let lastQrPayload = '';

    const buildActiveQrPayload = () => {
      switch (activeQrType) {
        case 'wifi':
          return qr.buildWifiPayload({
            ssid: qrWifiSsid?.value || '',
            password: qrWifiPassword?.value || '',
            encryption: qrWifiEncryption?.value || 'WPA',
            hidden: Boolean(qrWifiHidden?.checked)
          });
        case 'pix':
          return qr.buildPixPayload({
            key: qrPixKey?.value || '',
            merchantName: qrPixName?.value || '',
            merchantCity: qrPixCity?.value || '',
            amount: qrPixAmount?.value || '',
            txid: qrPixTxid?.value || '***',
            description: qrPixDescription?.value || ''
          });
        case 'vcard':
          return qr.buildVCardPayload({
            name: qrVcardName?.value || '',
            phone: qrVcardPhone?.value || '',
            email: qrVcardEmail?.value || '',
            org: qrVcardOrg?.value || '',
            title: qrVcardTitle?.value || '',
            url: qrVcardUrl?.value || '',
            address: qrVcardAddress?.value || ''
          });
        case 'whatsapp':
          return qr.buildWhatsAppPayload({
            phone: qrWaPhone?.value || '',
            message: qrWaMessage?.value || ''
          });
        case 'email':
          return qr.buildEmailPayload({
            to: qrEmailTo?.value || '',
            subject: qrEmailSubject?.value || '',
            body: qrEmailBody?.value || ''
          });
        case 'text':
        default:
          return qr.buildTextPayload({ text: qrText?.value || '' });
      }
    };

    const getQrOptions = () => ({
      sizePx: parseInt(qrSize?.value || '280', 10),
      margin: parseInt(qrMargin?.value || '4', 10),
      fgColor: qrFgColor?.value || '#000000',
      bgColor: qrBgColor?.value || '#FFFFFF',
      transparentBg: Boolean(qrTransparentBg?.checked),
      caption: qrCaption?.value || ''
    });

    const renderQr = () => {
      const opts = getQrOptions();
      const ecc = qrEcc?.value || 'M';

      if (qrSizeVal) qrSizeVal.textContent = `${opts.sizePx}px`;
      if (qrMarginVal) qrMarginVal.textContent = String(opts.margin);
      if (qrPreviewStage) qrPreviewStage.classList.toggle('transparent-grid', opts.transparentBg);

      const payload = buildActiveQrPayload();
      lastQrPayload = payload;
      if (qrPayloadPreview) qrPayloadPreview.value = payload;

      if (!payload) {
        lastQrMatrix = null;
        if (qrPreviewCanvas) {
          const ctx = qrPreviewCanvas.getContext('2d');
          qrPreviewCanvas.width = 220;
          qrPreviewCanvas.height = 220;
          ctx.clearRect(0, 0, 220, 220);
        }
        if (qrMetaBadge) {
          qrMetaBadge.textContent = i18n.t('qrEmptyPrompt');
          qrMetaBadge.classList.remove('ok');
          qrMetaBadge.classList.add('error');
        }
        return;
      }

      const encoded = qr.encode(payload, ecc);
      lastQrMatrix = encoded;
      if (encoded.valid) {
        qr.renderToCanvas(qrPreviewCanvas, encoded, opts);
        if (qrMetaBadge) {
          qrMetaBadge.textContent = `${i18n.t('qrValidStatus')} • v${encoded.version} (${encoded.size}×${encoded.size}) • ECC ${encoded.eccLevel}`;
          qrMetaBadge.classList.remove('error');
          qrMetaBadge.classList.add('ok');
        }
      } else {
        if (qrMetaBadge) {
          qrMetaBadge.textContent = encoded.error || 'Error';
          qrMetaBadge.classList.remove('ok');
          qrMetaBadge.classList.add('error');
        }
      }
    };

    qrTypeTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('.qr-type-tab');
      if (!btn) return;
      activeQrType = btn.dataset.qrType || 'text';
      qrTypeTabs.querySelectorAll('.qr-type-tab').forEach(b => b.classList.toggle('active', b === btn));
      qrPanels.forEach(p => p.classList.toggle('hidden', p.dataset.qrPanel !== activeQrType));
      renderQr();
    });

    [
      qrText, qrWifiSsid, qrWifiEncryption, qrWifiPassword, qrWifiHidden,
      qrPixKey, qrPixName, qrPixCity, qrPixAmount, qrPixTxid, qrPixDescription,
      qrVcardName, qrVcardPhone, qrVcardEmail, qrVcardOrg, qrVcardTitle, qrVcardUrl, qrVcardAddress,
      qrWaPhone, qrWaMessage, qrEmailTo, qrEmailSubject, qrEmailBody,
      qrSize, qrEcc, qrMargin, qrCaption, qrFgColor, qrBgColor, qrTransparentBg
    ].forEach((el) => {
      el?.addEventListener('input', renderQr);
      el?.addEventListener('change', renderQr);
    });

    btnQrCopyPayload?.addEventListener('click', async () => {
      if (!lastQrPayload) return;
      try {
        await navigator.clipboard.writeText(lastQrPayload);
        flashCodeGenButton(btnQrCopyPayload);
      } catch (_) {}
    });

    btnQrCopyPng?.addEventListener('click', () => {
      if (lastQrMatrix?.valid) copyCanvasAsPng(qrPreviewCanvas, btnQrCopyPng);
    });

    btnQrDownloadPng?.addEventListener('click', () => {
      if (!lastQrMatrix?.valid || !qrPreviewCanvas) return;
      downloadBlobOrUrl(qrPreviewCanvas.toDataURL('image/png'), `qrcode-${activeQrType}.png`);
    });

    btnQrDownloadSvg?.addEventListener('click', () => {
      if (!lastQrMatrix?.valid) return;
      const svgStr = qr.renderToSvg(lastQrMatrix, getQrOptions());
      downloadBlobOrUrl(svgStr, `qrcode-${activeQrType}.svg`, 'image/svg+xml;charset=utf-8');
    });

    if (qrText && !qrText.value) {
      qrText.value = 'https://github.com/thiagocarvalhodemello/QACaptureTool';
    }
    renderQr();
  }

  // Test Mass Data Manager (1-per-line QA lists with individual copy/paste & used tracking)
  if (window.TestMassManager) {
    const tm = window.TestMassManager;
    const tmCategoryTabs = document.getElementById('tmCategoryTabs');
    const btnTmAddCategory = document.getElementById('btnTmAddCategory');
    const btnTmRenameCategory = document.getElementById('btnTmRenameCategory');
    const btnTmDeleteCategory = document.getElementById('btnTmDeleteCategory');
    const tmInlineCatEditor = document.getElementById('tmInlineCatEditor');
    const tmCatEditorLabel = document.getElementById('tmCatEditorLabel');
    const tmCatNameInput = document.getElementById('tmCatNameInput');
    const btnTmCatNameSave = document.getElementById('btnTmCatNameSave');
    const btnTmCatNameCancel = document.getElementById('btnTmCatNameCancel');
    const tmRawInput = document.getElementById('tmRawInput');
    const tmSplitLabel = document.getElementById('tmSplitLabel');
    const tmTotalBadge = document.getElementById('tmTotalBadge');
    const btnTmDedupe = document.getElementById('btnTmDedupe');
    const btnTmImportFile = document.getElementById('btnTmImportFile');
    const tmFileInput = document.getElementById('tmFileInput');
    const btnTmClearList = document.getElementById('btnTmClearList');
    const tmFeedbackMsg = document.getElementById('tmFeedbackMsg');
    const tmUsedCounter = document.getElementById('tmUsedCounter');
    const btnTmCopyNext = document.getElementById('btnTmCopyNext');
    const btnTmResetUsed = document.getElementById('btnTmResetUsed');
    const tmSearchInput = document.getElementById('tmSearchInput');
    const tmStatusFilters = document.getElementById('tmStatusFilters');
    const tmPreviewList = document.getElementById('tmPreviewList');

    let testMassStore = tm.normalizeStore(appConfig.testMass);
    let activeStatusFilter = 'all';
    let inlineEditorMode = null; // 'add' | 'rename' | null

    const getActiveCategory = () => {
      return testMassStore.categories.find(c => c.id === testMassStore.activeCategoryId) || testMassStore.categories[0];
    };

    const persistTestMass = () => {
      appConfig.testMass = testMassStore;
      scheduleAutoSave();
    };

    const showTmFeedback = (msg, isError = false) => {
      if (!tmFeedbackMsg) return;
      tmFeedbackMsg.textContent = msg;
      tmFeedbackMsg.classList.remove('hidden', 'ok', 'error');
      tmFeedbackMsg.classList.add(isError ? 'error' : 'ok');
      setTimeout(() => {
        tmFeedbackMsg.classList.add('hidden');
      }, 2800);
    };

    const closeInlineCatEditor = () => {
      inlineEditorMode = null;
      tmInlineCatEditor?.classList.add('hidden');
      if (tmCatNameInput) tmCatNameInput.value = '';
    };

    const openInlineCatEditor = (mode) => {
      inlineEditorMode = mode;
      const active = getActiveCategory();
      if (tmCatEditorLabel) {
        tmCatEditorLabel.textContent = i18n.t(mode === 'rename' ? 'tmPromptRenameList' : 'tmPromptNewList');
      }
      if (tmCatNameInput) {
        tmCatNameInput.value = mode === 'rename' && active ? active.name : '';
      }
      tmInlineCatEditor?.classList.remove('hidden');
      setTimeout(() => {
        tmCatNameInput?.focus();
        tmCatNameInput?.select();
      }, 20);
    };

    const commitInlineCatEditor = () => {
      const name = (tmCatNameInput?.value || '').trim();
      if (!name) return;
      if (inlineEditorMode === 'add') {
        const created = tm.createCategory(name, testMassStore.categories.map(c => c.id));
        testMassStore.categories.push(created);
        testMassStore.activeCategoryId = created.id;
      } else if (inlineEditorMode === 'rename') {
        const active = getActiveCategory();
        if (active) active.name = name;
      }
      closeInlineCatEditor();
      persistTestMass();
      syncActiveCategoryInputs();
      renderTestMassUI();
    };

    const syncActiveCategoryInputs = () => {
      const active = getActiveCategory();
      if (!active) return;
      if (tmRawInput) tmRawInput.value = active.rawText || '';
      if (tmSplitLabel) tmSplitLabel.checked = Boolean(active.splitLabel);
    };

    let draggedCatId = null;

    const renderCategoryTabs = () => {
      if (!tmCategoryTabs) return;
      tmCategoryTabs.innerHTML = '';

      const clearDropMarkers = () => {
        tmCategoryTabs.querySelectorAll('.tm-cat-pill').forEach((el) => {
          el.classList.remove('drag-over-left', 'drag-over-right');
        });
      };

      testMassStore.categories.forEach((cat) => {
        const count = tm.parseLines(cat.rawText, { splitLabel: cat.splitLabel }).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tm-cat-pill';
        btn.draggable = true;
        btn.dataset.catId = cat.id;
        btn.title = i18n.t('tmDragReorderHint');
        if (cat.id === testMassStore.activeCategoryId) btn.classList.add('active');

        const nameSpan = document.createElement('span');
        nameSpan.textContent = cat.name;
        const countSpan = document.createElement('span');
        countSpan.className = 'tm-cat-count';
        countSpan.textContent = String(count);

        btn.appendChild(nameSpan);
        btn.appendChild(countSpan);

        btn.addEventListener('click', () => {
          closeInlineCatEditor();
          testMassStore.activeCategoryId = cat.id;
          persistTestMass();
          syncActiveCategoryInputs();
          renderTestMassUI();
        });

        btn.addEventListener('dragstart', (e) => {
          draggedCatId = cat.id;
          btn.classList.add('is-dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', cat.id);
          }
        });

        btn.addEventListener('dragover', (e) => {
          if (!draggedCatId || draggedCatId === cat.id) return;
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          clearDropMarkers();
          const rect = btn.getBoundingClientRect();
          const isLeft = (e.clientX - rect.left) < rect.width / 2;
          btn.classList.add(isLeft ? 'drag-over-left' : 'drag-over-right');
        });

        btn.addEventListener('dragleave', () => {
          btn.classList.remove('drag-over-left', 'drag-over-right');
        });

        btn.addEventListener('drop', (e) => {
          e.preventDefault();
          const sourceId = draggedCatId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
          clearDropMarkers();
          if (!sourceId || sourceId === cat.id) return;
          testMassStore.categories = tm.reorderCategories(testMassStore.categories, sourceId, cat.id);
          draggedCatId = null;
          persistTestMass();
          renderCategoryTabs();
        });

        btn.addEventListener('dragend', () => {
          draggedCatId = null;
          btn.classList.remove('is-dragging');
          clearDropMarkers();
        });

        tmCategoryTabs.appendChild(btn);
      });

      if (btnTmDeleteCategory) {
        btnTmDeleteCategory.disabled = testMassStore.categories.length <= 1;
      }
    };

    const copyItemValue = async (item, btnEl = null) => {
      if (!item || !item.value) return;
      const active = getActiveCategory();
      try {
        await navigator.clipboard.writeText(item.value);
      } catch (err) {
        console.warn('TestMass clipboard copy failed:', err);
      }
      if (active) {
        if (!Array.isArray(active.usedValues)) active.usedValues = [];
        if (!active.usedValues.includes(item.value)) {
          active.usedValues.push(item.value);
        }
        persistTestMass();
      }
      if (btnEl) {
        flashCodeGenButton(btnEl);
      }
      setTimeout(() => {
        renderTestMassPreview();
      }, btnEl ? 650 : 0);
    };

    const renderTestMassPreview = () => {
      const active = getActiveCategory();
      if (!active || !tmPreviewList) return;

      const allItems = tm.parseLines(active.rawText, { splitLabel: active.splitLabel });
      const usedSet = new Set(Array.isArray(active.usedValues) ? active.usedValues : []);
      const usedCount = allItems.reduce((acc, it) => acc + (usedSet.has(it.value) ? 1 : 0), 0);

      if (tmTotalBadge) {
        tmTotalBadge.textContent = `${allItems.length} ${i18n.t('tmItemsLabel')}`;
      }
      if (tmUsedCounter) {
        tmUsedCounter.textContent = `${usedCount} / ${allItems.length} ${i18n.t('tmUsedLabel')}`;
      }

      const filtered = tm.filterItems(allItems, {
        query: tmSearchInput?.value || '',
        status: activeStatusFilter,
        usedSet
      });

      tmPreviewList.innerHTML = '';

      if (allItems.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tm-empty-state';
        empty.textContent = i18n.t('tmEmptyHint');
        tmPreviewList.appendChild(empty);
        return;
      }

      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tm-empty-state';
        empty.textContent = i18n.t('tmNoMatchHint');
        tmPreviewList.appendChild(empty);
        return;
      }

      filtered.forEach((item) => {
        const isUsed = usedSet.has(item.value);
        const row = document.createElement('div');
        row.className = 'tm-item-row';
        row.dataset.tmIndex = String(item.index);
        if (isUsed) row.classList.add('is-used');

        const idxBadge = document.createElement('span');
        idxBadge.className = 'tm-item-index';
        idxBadge.textContent = `#${item.index + 1}`;
        row.appendChild(idxBadge);

        if (item.label) {
          const lblPill = document.createElement('span');
          lblPill.className = 'tm-item-label';
          lblPill.title = item.label;
          lblPill.textContent = item.label;
          row.appendChild(lblPill);
        }

        const valEl = document.createElement('span');
        valEl.className = 'tm-item-value';
        valEl.title = item.value;
        valEl.textContent = isUsed ? `✓ ${item.value}` : item.value;
        row.appendChild(valEl);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'tm-copy-btn';
        copyBtn.textContent = i18n.t('tdCopy');
        copyBtn.addEventListener('click', () => copyItemValue(item, copyBtn));
        valEl.addEventListener('click', () => copyItemValue(item, copyBtn));
        row.appendChild(copyBtn);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'tm-remove-btn';
        removeBtn.title = i18n.t('tmBtnDeleteList');
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => {
          active.rawText = tm.removeLineAtIndex(active.rawText, item.index);
          if (tmRawInput) tmRawInput.value = active.rawText;
          persistTestMass();
          renderTestMassUI();
        });
        row.appendChild(removeBtn);

        tmPreviewList.appendChild(row);
      });
    };

    const renderTestMassUI = () => {
      renderCategoryTabs();
      renderTestMassPreview();
    };

    tmRawInput?.addEventListener('input', () => {
      const active = getActiveCategory();
      if (!active) return;
      active.rawText = tmRawInput.value;
      persistTestMass();
      renderTestMassUI();
    });

    tmSplitLabel?.addEventListener('change', () => {
      const active = getActiveCategory();
      if (!active) return;
      active.splitLabel = tmSplitLabel.checked;
      persistTestMass();
      renderTestMassPreview();
    });

    btnTmAddCategory?.addEventListener('click', () => openInlineCatEditor('add'));
    btnTmRenameCategory?.addEventListener('click', () => openInlineCatEditor('rename'));
    btnTmCatNameSave?.addEventListener('click', commitInlineCatEditor);
    btnTmCatNameCancel?.addEventListener('click', closeInlineCatEditor);
    tmCatNameInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitInlineCatEditor();
      } else if (e.key === 'Escape') {
        closeInlineCatEditor();
      }
    });

    btnTmDeleteCategory?.addEventListener('click', () => {
      if (testMassStore.categories.length <= 1) return;
      const active = getActiveCategory();
      if (!active) return;
      if (active.rawText.trim() && !confirm(`${i18n.t('tmConfirmDeleteList')} "${active.name}"?`)) {
        return;
      }
      testMassStore.categories = testMassStore.categories.filter(c => c.id !== active.id);
      testMassStore.activeCategoryId = testMassStore.categories[0].id;
      persistTestMass();
      syncActiveCategoryInputs();
      renderTestMassUI();
    });

    btnTmDedupe?.addEventListener('click', () => {
      const active = getActiveCategory();
      if (!active) return;
      const res = tm.deduplicateText(active.rawText);
      active.rawText = res.text;
      if (tmRawInput) tmRawInput.value = res.text;
      persistTestMass();
      renderTestMassUI();
      showTmFeedback(`${i18n.t('tmDedupedMsg')} ${res.removedCount}`);
    });

    btnTmClearList?.addEventListener('click', () => {
      const active = getActiveCategory();
      if (!active || (!active.rawText && (!active.usedValues || active.usedValues.length === 0))) return;
      if (!confirm(i18n.t('tmConfirmClear'))) return;
      active.rawText = '';
      active.usedValues = [];
      if (tmRawInput) tmRawInput.value = '';
      persistTestMass();
      renderTestMassUI();
    });

    btnTmImportFile?.addEventListener('click', () => tmFileInput?.click());
    tmFileInput?.addEventListener('change', () => {
      const file = tmFileInput.files && tmFileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const importedText = String(reader.result || '').replace(/^\uFEFF/, '').trim();
        const active = getActiveCategory();
        if (active && importedText) {
          active.rawText = active.rawText.trim()
            ? `${active.rawText.trim()}\n${importedText}`
            : importedText;
          if (tmRawInput) tmRawInput.value = active.rawText;
          persistTestMass();
          renderTestMassUI();
        }
        tmFileInput.value = '';
      };
      reader.readAsText(file, 'utf-8');
    });

    btnTmCopyNext?.addEventListener('click', async () => {
      const active = getActiveCategory();
      if (!active) return;
      const items = tm.parseLines(active.rawText, { splitLabel: active.splitLabel });
      const usedSet = new Set(Array.isArray(active.usedValues) ? active.usedValues : []);
      const nextItem = tm.getNextUnusedItem(items, usedSet);
      if (!nextItem) {
        showTmFeedback(i18n.t('tmAllUsedMsg'), true);
        return;
      }
      await copyItemValue(nextItem, btnTmCopyNext);
      const matchingRow = tmPreviewList?.querySelector(`[data-tm-index="${nextItem.index}"]`);
      matchingRow?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });

    btnTmResetUsed?.addEventListener('click', () => {
      const active = getActiveCategory();
      if (!active) return;
      active.usedValues = [];
      persistTestMass();
      renderTestMassPreview();
    });

    tmSearchInput?.addEventListener('input', renderTestMassPreview);
    tmStatusFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('.tm-status-pill');
      if (!btn) return;
      activeStatusFilter = btn.dataset.tmStatus || 'all';
      tmStatusFilters.querySelectorAll('.tm-status-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderTestMassPreview();
    });

    syncActiveCategoryInputs();
    renderTestMassUI();
  }

  // Reusable horizontal panel split resizer (persisted per layout)
  function bindHorizontalSplitResizer({ layoutEl, resizerEl, cssVar, storageKey, defaultPct = 50, minPct = 22, maxPct = 76 }) {
    if (!layoutEl || !resizerEl) return;

    const applyPct = (pct) => {
      const clamped = Math.max(minPct, Math.min(maxPct, Number(pct) || defaultPct));
      layoutEl.style.setProperty(cssVar, `${clamped.toFixed(2)}%`);
      return clamped;
    };

    const saved = parseFloat(localStorage.getItem(storageKey) || String(defaultPct));
    if (Number.isFinite(saved)) {
      applyPct(saved);
    }

    let isDraggingSplit = false;

    const onMouseMove = (e) => {
      if (!isDraggingSplit) return;
      const rect = layoutEl.getBoundingClientRect();
      if (!rect.width) return;
      const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
      applyPct(rawPct);
    };

    const onMouseUp = () => {
      if (!isDraggingSplit) return;
      isDraggingSplit = false;
      resizerEl.classList.remove('is-dragging');
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      const curPct = parseFloat(layoutEl.style.getPropertyValue(cssVar));
      if (Number.isFinite(curPct)) {
        localStorage.setItem(storageKey, String(curPct));
      }
    };

    resizerEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      isDraggingSplit = true;
      resizerEl.classList.add('is-dragging');
      document.body.style.cursor = 'col-resize';
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });

    resizerEl.addEventListener('dblclick', () => {
      const resetPct = applyPct(defaultPct);
      localStorage.setItem(storageKey, String(resetPct));
    });
  }

  bindHorizontalSplitResizer({
    layoutEl: document.getElementById('tmSplitLayout'),
    resizerEl: document.getElementById('tmSplitResizer'),
    cssVar: '--tm-left-pct',
    storageKey: 'tmSplitLeftPct',
    defaultPct: 46,
    minPct: 22,
    maxPct: 75
  });

  bindHorizontalSplitResizer({
    layoutEl: document.getElementById('bcSplitLayout'),
    resizerEl: document.getElementById('bcSplitResizer'),
    cssVar: '--codegen-left-pct',
    storageKey: 'bcSplitLeftPct',
    defaultPct: 56,
    minPct: 26,
    maxPct: 76
  });

  bindHorizontalSplitResizer({
    layoutEl: document.getElementById('qrSplitLayout'),
    resizerEl: document.getElementById('qrSplitResizer'),
    cssVar: '--codegen-left-pct',
    storageKey: 'qrSplitLeftPct',
    defaultPct: 56,
    minPct: 26,
    maxPct: 76
  });

  // Integration & Test Tools (API Tester + Database Query)
  if (window.IntegrationToolsUI) {
    let intToastTimer = null;
    const showIntegrationToast = (message, isError = false) => {
      let toastEl = document.getElementById('integrationToast');
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.id = 'integrationToast';
        toastEl.className = 'int-toast hidden';
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = message;
      toastEl.classList.toggle('error', Boolean(isError));
      toastEl.classList.remove('hidden');
      clearTimeout(intToastTimer);
      intToastTimer = setTimeout(() => {
        toastEl.classList.add('hidden');
      }, 2800);
    };

    window.IntegrationToolsUI.init({
      appConfig,
      i18n,
      saveIntegrationConfig: (nextIntegrationTools) => {
        appConfig.integrationTools = nextIntegrationTools;
        scheduleAutoSave();
      },
      showToast: showIntegrationToast
    });
  }

  // Initial Google Drive UI status
  await updateGDriveStatusUI();

  // Application Auto-Updater & Version Check
  const btnHeaderUpdate = document.getElementById('btnHeaderUpdate');
  const headerUpdateLabel = document.getElementById('headerUpdateLabel');
  const btnGeneralCheckUpdates = document.getElementById('btnGeneralCheckUpdates');
  const generalUpdateStatus = document.getElementById('generalUpdateStatus');
  const btnAboutCheckUpdates = document.getElementById('btnAboutCheckUpdates');
  const aboutUpdateStatus = document.getElementById('aboutUpdateStatus');
  const aboutVersionTag = document.getElementById('aboutVersionTag');

  const modalAppUpdate = document.getElementById('modalAppUpdate');
  const btnCloseUpdateModalX = document.getElementById('btnCloseUpdateModalX');
  const updateCurrentVer = document.getElementById('updateCurrentVer');
  const updateLatestVer = document.getElementById('updateLatestVer');
  const updatePackageMeta = document.getElementById('updatePackageMeta');
  const updateReleaseNotes = document.getElementById('updateReleaseNotes');
  const chkUpdateKeepConfig = document.getElementById('chkUpdateKeepConfig');
  const updateProgressContainer = document.getElementById('updateProgressContainer');
  const updateProgressStatus = document.getElementById('updateProgressStatus');
  const updateProgressFill = document.getElementById('updateProgressFill');
  const updateProgressDetail = document.getElementById('updateProgressDetail');
  const updateErrorMessage = document.getElementById('updateErrorMessage');
  const btnOpenUpdateRelease = document.getElementById('btnOpenUpdateRelease');
  const btnCancelUpdate = document.getElementById('btnCancelUpdate');
  const btnStartUpdate = document.getElementById('btnStartUpdate');

  let latestUpdateInfo = null;
  let isCheckingUpdates = false;
  let isDownloadingUpdate = false;
  let isInstallingUpdate = false;

  function formatMegabytes(bytes) {
    if (!bytes || bytes <= 0) return '';
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function setInlineUpdateStatus(text, stateClass = '') {
    [generalUpdateStatus, aboutUpdateStatus].forEach((el) => {
      if (!el) return;
      el.textContent = text;
      el.classList.remove('ok', 'available', 'error');
      if (stateClass) el.classList.add(stateClass);
    });
  }

  function resetUpdateModalProgress() {
    updateProgressContainer?.classList.add('hidden');
    if (updateProgressFill) updateProgressFill.style.width = '0%';
    if (updateProgressStatus) updateProgressStatus.textContent = '';
    if (updateProgressDetail) updateProgressDetail.textContent = '';
    updateErrorMessage?.classList.add('hidden');
    if (updateErrorMessage) updateErrorMessage.textContent = '';
    if (btnStartUpdate) btnStartUpdate.disabled = false;
    if (btnCancelUpdate) btnCancelUpdate.textContent = i18n.t('btnUpdateLater');
  }

  function openUpdateModal(info) {
    if (!info || !modalAppUpdate) return;
    latestUpdateInfo = info;
    if (!isDownloadingUpdate && !isInstallingUpdate) {
      resetUpdateModalProgress();
    }

    if (updateCurrentVer) updateCurrentVer.textContent = `v${info.currentVersion}`;
    if (updateLatestVer) updateLatestVer.textContent = `v${info.latestVersion}`;

    const modeKey = info.installMode === 'portable'
      ? 'updateModePortable'
      : (info.installMode === 'dev' ? 'updateModeDev' : 'updateModeInstalled');
    const assetName = info.selectedAsset?.name || 'Windows Release (.exe)';
    const assetSize = info.selectedAsset?.size ? ` • ${formatMegabytes(info.selectedAsset.size)}` : '';
    if (updatePackageMeta) {
      updatePackageMeta.textContent = `${i18n.t(modeKey)} • ${assetName}${assetSize}`;
    }

    if (updateReleaseNotes) {
      const notes = (info.releaseNotes || '').trim();
      updateReleaseNotes.textContent = notes || i18n.t('updateNoNotes');
    }

    if (chkUpdateKeepConfig) {
      chkUpdateKeepConfig.checked = appConfig.updates?.keepUserConfig !== false;
    }

    modalAppUpdate.classList.add('active');
  }

  async function closeUpdateModal() {
    if (isInstallingUpdate) return;
    if (isDownloadingUpdate && window.qaAPI?.cancelAppUpdateDownload) {
      await window.qaAPI.cancelAppUpdateDownload().catch(() => {});
      isDownloadingUpdate = false;
    }
    resetUpdateModalProgress();
    modalAppUpdate?.classList.remove('active');
  }

  async function checkForAppUpdates({ manual = false } = {}) {
    if (isCheckingUpdates || !window.qaAPI?.checkForUpdates) return null;
    isCheckingUpdates = true;
    if (btnGeneralCheckUpdates) btnGeneralCheckUpdates.disabled = true;
    if (btnAboutCheckUpdates) btnAboutCheckUpdates.disabled = true;
    if (manual) {
      setInlineUpdateStatus(i18n.t('updateChecking'));
    }

    try {
      const res = await window.qaAPI.checkForUpdates();
      if (res && res.success) {
        if (res.updateAvailable) {
          latestUpdateInfo = res;
          setInlineUpdateStatus(`${i18n.t('updateAvailableShort')}: v${res.latestVersion}`, 'available');
          if (headerUpdateLabel) headerUpdateLabel.textContent = `v${res.latestVersion}`;
          btnHeaderUpdate?.classList.remove('hidden');
          openUpdateModal(res);
        } else {
          btnHeaderUpdate?.classList.add('hidden');
          setInlineUpdateStatus(manual ? `✓ ${i18n.t('updateUpToDate')} (v${res.currentVersion})` : '', manual ? 'ok' : '');
        }
      } else if (manual) {
        const msg = res?.error ? `${i18n.t('updateCheckError')}: ${res.error}` : i18n.t('updateCheckError');
        setInlineUpdateStatus(msg, 'error');
      }
      return res;
    } catch (err) {
      if (manual) {
        setInlineUpdateStatus(`${i18n.t('updateCheckError')}: ${err.message || ''}`, 'error');
      }
      return null;
    } finally {
      isCheckingUpdates = false;
      if (btnGeneralCheckUpdates) btnGeneralCheckUpdates.disabled = false;
      if (btnAboutCheckUpdates) btnAboutCheckUpdates.disabled = false;
    }
  }

  if (window.qaAPI?.getAppUpdateInfo) {
    try {
      const appInfo = await window.qaAPI.getAppUpdateInfo();
      if (appInfo && appInfo.currentVersion && aboutVersionTag) {
        aboutVersionTag.textContent = `Version ${appInfo.currentVersion} (Windows Release)`;
      }
    } catch (_) {}
  }

  if (window.qaAPI?.onUpdateProgress) {
    window.qaAPI.onUpdateProgress((progress) => {
      if (!progress) return;
      updateProgressContainer?.classList.remove('hidden');
      if (progress.phase === 'downloading') {
        const pct = Number(progress.percent) || 0;
        if (updateProgressFill) updateProgressFill.style.width = `${pct}%`;
        if (updateProgressStatus) {
          updateProgressStatus.textContent = `${i18n.t('updateDownloading')} (${pct}%)`;
        }
        const dlMb = formatMegabytes(progress.downloadedBytes) || '0.00 MB';
        const totMb = progress.totalBytes ? ` / ${formatMegabytes(progress.totalBytes)}` : '';
        const speedMb = progress.speedBps ? ` • ${(progress.speedBps / (1024 * 1024)).toFixed(2)} MB/s` : '';
        if (updateProgressDetail) {
          updateProgressDetail.textContent = `${dlMb}${totMb}${speedMb}`;
        }
      } else if (progress.phase === 'downloaded') {
        if (updateProgressFill) updateProgressFill.style.width = '100%';
        if (updateProgressStatus) updateProgressStatus.textContent = i18n.t('updatePreparingInstall');
      }
    });
  }

  btnHeaderUpdate?.addEventListener('click', () => {
    if (latestUpdateInfo) openUpdateModal(latestUpdateInfo);
    else checkForAppUpdates({ manual: true });
  });
  btnGeneralCheckUpdates?.addEventListener('click', () => checkForAppUpdates({ manual: true }));
  btnAboutCheckUpdates?.addEventListener('click', () => checkForAppUpdates({ manual: true }));
  btnCloseUpdateModalX?.addEventListener('click', closeUpdateModal);
  btnCancelUpdate?.addEventListener('click', closeUpdateModal);
  modalAppUpdate?.addEventListener('click', (e) => {
    if (e.target === modalAppUpdate) closeUpdateModal();
  });

  btnOpenUpdateRelease?.addEventListener('click', () => {
    const targetUrl = latestUpdateInfo?.releaseUrl || latestUpdateInfo?.repoUrl;
    if (targetUrl && window.qaAPI?.openExternalUrl) {
      window.qaAPI.openExternalUrl(targetUrl);
    }
  });

  btnStartUpdate?.addEventListener('click', async () => {
    if (isDownloadingUpdate || isInstallingUpdate) return;
    if (updateErrorMessage) updateErrorMessage.classList.add('hidden');

    if (captureEngine && captureEngine.isRecording) {
      if (updateErrorMessage) {
        updateErrorMessage.textContent = i18n.t('updateRecordingBlocked');
        updateErrorMessage.classList.remove('hidden');
      }
      return;
    }

    const asset = latestUpdateInfo?.selectedAsset;
    if (!asset || !asset.downloadUrl) {
      if (updateErrorMessage) {
        updateErrorMessage.textContent = i18n.t('updateNoAssetError');
        updateErrorMessage.classList.remove('hidden');
      }
      return;
    }

    isDownloadingUpdate = true;
    btnStartUpdate.disabled = true;
    if (btnCancelUpdate) btnCancelUpdate.textContent = i18n.t('btnCancelDownload');
    updateProgressContainer?.classList.remove('hidden');
    if (updateProgressStatus) updateProgressStatus.textContent = i18n.t('updateDownloading');
    if (updateProgressFill) updateProgressFill.style.width = '0%';
    if (updateProgressDetail) updateProgressDetail.textContent = '';

    try {
      const dlRes = await window.qaAPI.downloadAppUpdate({
        downloadUrl: asset.downloadUrl,
        fileName: asset.name,
        expectedSize: asset.size || 0
      });

      isDownloadingUpdate = false;

      if (!dlRes || !dlRes.success) {
        btnStartUpdate.disabled = false;
        if (btnCancelUpdate) btnCancelUpdate.textContent = i18n.t('btnUpdateLater');
        if (dlRes && dlRes.cancelled) {
          resetUpdateModalProgress();
          if (updateErrorMessage) {
            updateErrorMessage.textContent = i18n.t('updateDownloadCancelled');
            updateErrorMessage.classList.remove('hidden');
          }
        } else if (updateErrorMessage) {
          updateErrorMessage.textContent = (dlRes && dlRes.error) || i18n.t('updateCheckError');
          updateErrorMessage.classList.remove('hidden');
        }
        return;
      }

      isInstallingUpdate = true;
      if (btnCancelUpdate) btnCancelUpdate.disabled = true;
      if (btnCloseUpdateModalX) btnCloseUpdateModalX.disabled = true;
      const keepUserConfig = chkUpdateKeepConfig ? chkUpdateKeepConfig.checked : true;

      if (window.qaAPI?.saveConfig) {
        await window.qaAPI.saveConfig({
          updates: {
            ...(appConfig.updates || {}),
            autoCheck: chkAutoCheckUpdates ? chkAutoCheckUpdates.checked : true,
            keepUserConfig
          }
        }).catch(() => {});
      }

      if (updateProgressStatus) {
        updateProgressStatus.textContent = i18n.t('updateLaunchingInstaller');
      }

      const instRes = await window.qaAPI.installAppUpdate({
        filePath: dlRes.filePath,
        targetFileName: asset.name,
        keepUserConfig,
        latestVersion: latestUpdateInfo.latestVersion
      });

      if (!instRes || !instRes.success) {
        isInstallingUpdate = false;
        btnStartUpdate.disabled = false;
        if (btnCancelUpdate) {
          btnCancelUpdate.disabled = false;
          btnCancelUpdate.textContent = i18n.t('btnUpdateLater');
        }
        if (btnCloseUpdateModalX) btnCloseUpdateModalX.disabled = false;
        if (updateErrorMessage) {
          updateErrorMessage.textContent = (instRes && instRes.error) || 'Failed to launch clean installer.';
          updateErrorMessage.classList.remove('hidden');
        }
      }
    } catch (err) {
      isDownloadingUpdate = false;
      isInstallingUpdate = false;
      btnStartUpdate.disabled = false;
      if (btnCancelUpdate) {
        btnCancelUpdate.disabled = false;
        btnCancelUpdate.textContent = i18n.t('btnUpdateLater');
      }
      if (btnCloseUpdateModalX) btnCloseUpdateModalX.disabled = false;
      if (updateErrorMessage) {
        updateErrorMessage.textContent = err.message || 'Unexpected error during update.';
        updateErrorMessage.classList.remove('hidden');
      }
    }
  });

  // Check for updates automatically at startup (only when enabled by edition policy)
  setTimeout(() => {
    if (securityPolicy.allowAutoUpdater && appConfig.updates?.autoCheck !== false) {
      checkForAppUpdates({ manual: false });
    }
  }, 1500);

  // Initial load
  await refreshSources();
});
