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
  const chkGenerateCaptions = document.getElementById('chkGenerateCaptions');
  const chkHideDuringRecording = document.getElementById('chkHideDuringRecording');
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
  }

  // In-memory recordings cache for Library
  let currentRecordings = [];

  // Load config
  let appConfig = await window.qaAPI.getConfig();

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

  let currentMode = 'screen';
  let availableSources = [];
  let selectedSource = null;

  // Restore General Settings values from config
  if (inputOutputDir) {
    inputOutputDir.value = appConfig.outputDirectory;
  }
  if (chkGenerateCaptions) {
    chkGenerateCaptions.checked = appConfig.recording?.generateCaptions ?? true;
  }
  if (chkHideDuringRecording) {
    chkHideDuringRecording.checked = appConfig.recording?.hideDuringRecording ?? true;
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
  }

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
    if (window.qaAPI.broadcastLanguage) {
      window.qaAPI.broadcastLanguage(selectedLang);
    }
    loadRecordingsLibrary();
  });

  if (window.qaAPI.onLanguageChanged) {
    window.qaAPI.onLanguageChanged((lang) => {
      if (lang && lang !== i18n.getLanguage()) {
        i18n.setLanguage(lang);
        if (selLanguage) selLanguage.value = lang;
        if (recBtnLabel) {
          recBtnLabel.textContent = i18n.t(captureEngine.isRecording ? 'stopLabel' : 'recLabel');
        }
        loadRecordingsLibrary();
      }
    });
  }

  // Save General Settings Handler
  btnSaveSettings?.addEventListener('click', async () => {
    const updatedConfig = {
      language: selLanguage ? selLanguage.value : 'en',
      outputDirectory: inputOutputDir ? inputOutputDir.value : appConfig.outputDirectory,
      recording: {
        ...appConfig.recording,
        generateCaptions: chkGenerateCaptions ? chkGenerateCaptions.checked : true,
        hideDuringRecording: chkHideDuringRecording ? chkHideDuringRecording.checked : true
      },
      qa: {
        ...appConfig.qa,
        autoGenerateBugReport: document.getElementById('chkAutoDefectReport')?.checked ?? true,
        includeSystemSpecs: document.getElementById('chkIncludeTelemetry')?.checked ?? true,
        generateCaptions: chkGenerateCaptions ? chkGenerateCaptions.checked : true
      }
    };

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
    const chosenFps = parseInt(selFps?.value || '60', 10);
    const updatedRecordingConfig = {
      ...appConfig.recording,
      format: selFormat?.value || 'webm',
      fps: chosenFps,
      videoBitrate: parseInt(selBitrate?.value || '8000000', 10),
      showCursor: chkShowCursor?.checked ?? true,
      clickEffect: chkClickEffect?.checked ?? true,
      pointerLocator: chkPointerLocator?.checked ?? true,
      cursorHighlight: chkCursorHighlight?.checked ?? true,
      cursorHighlightColor: cursorHighlightColor?.value || '#FFE600',
      cursorHighlightSize: parseInt(cursorHighlightSize?.value || '40', 10),
      includeSystemAudio: chkSysAudio?.checked ?? true,
      includeMicrophone: chkMicAudio?.checked ?? true,
      selectedAudioInput: selMicDevice?.value || 'default'
    };

    const res = await window.qaAPI.saveConfig({ recording: updatedRecordingConfig });
    if (res.success) {
      appConfig.recording = updatedRecordingConfig;
      
      // Update top FPS indicator badge to reflect saved selection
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
    }
  });

  // Initialize Telemetry
  try {
    const telemetry = await window.qaAPI.getSystemTelemetry();
    window.BugReportGenerator.renderTelemetryGrid('telemetryDataGrid', telemetry);
  } catch (err) {
    console.error('Failed to load telemetry:', err);
  }

  // Tab Navigation
  const navItems = document.querySelectorAll('.nav-item');
  const tabPages = document.querySelectorAll('.tab-page');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetTab = item.dataset.tab;
      navItems.forEach(n => n.classList.remove('active'));
      tabPages.forEach(p => p.classList.remove('active'));

      item.classList.add('active');
      const targetPage = document.getElementById(`tab-${targetTab}`);
      if (targetPage) targetPage.classList.add('active');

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
        opt.value = src.id;
        opt.textContent = `${src.name} (${src.id.startsWith('screen') ? 'Display' : 'Window'})`;
        selectSource.appendChild(opt);
      });

      selectedSource = availableSources[0];
      await attachPreviewStream(selectedSource.id);
    } catch (e) {
      console.error('Error refreshing sources:', e);
    }
  }

  async function attachPreviewStream(sourceId) {
    try {
      const fps = parseInt(selFps?.value || appConfig.recording?.fps || '30', 10);
      const stream = await captureEngine.initializeSourceStream(sourceId, currentMode, { fps });
      livePreview.srcObject = stream;
      previewPlaceholder.style.display = 'none';

      livePreview.onloadedmetadata = () => {
        previewResolution.textContent = `${livePreview.videoWidth} × ${livePreview.videoHeight}`;
      };
    } catch (err) {
      console.warn('Could not attach preview stream:', err);
      previewPlaceholder.style.display = 'flex';
    }
  }

  selectSource.addEventListener('change', async (e) => {
    const src = availableSources.find(s => s.id === e.target.value);
    if (src) {
      selectedSource = src;
      await attachPreviewStream(src.id);
    }
  });

  btnRefreshSources.addEventListener('click', refreshSources);

  // Listen for Selection Overlay bounds changes
  if (window.qaAPI.onBoundsChange) {
    window.qaAPI.onBoundsChange((bounds) => {
      captureEngine.setTargetBounds(bounds);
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
        const shouldHide = chkHideDuringRecording ? chkHideDuringRecording.checked : (currentSavedConfig.recording?.hideDuringRecording ?? true);

        if (!selectedSource && currentMode !== 'audio') {
          await refreshSources();
        }

        // Re-initialize source stream to guarantee exact target FPS and constraints
        if (selectedSource && currentMode !== 'audio') {
          await captureEngine.initializeSourceStream(selectedSource.id, currentMode, { fps });
          if (livePreview) {
            livePreview.srcObject = captureEngine.activeStream;
          }
        }

        // Start speech captions if enabled
        if (shouldGenCaptions && includeMic) {
          captionGenerator.start(i18n.getLanguage());
        }

        syncLiveCursorConfig();

        await captureEngine.startRecording({
          format,
          fps,
          videoBitrate,
          includeMic,
          includeSystem,
          selectedMicId,
          mode: currentMode,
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

        // Broadcast recording state to overlays
        window.qaAPI.broadcastState({ isRecording: true, isPaused: false });

        // Update UI
        btnRec.classList.add('recording');
        recBtnLabel.textContent = i18n.t('stopLabel');
        btnPause.disabled = false;
        statusBadge.className = 'status-badge status-recording';
        statusText.textContent = i18n.t('statusRecording');

        // Hide program during recording if enabled
        if (shouldHide) {
          await window.qaAPI.setProgramHiddenState(true);
        }
      } catch (err) {
        console.error('Failed to start recording:', err);
        alert('Could not start recording: ' + err.message);
      }
    } else {
      // STOP RECORDING
      try {
        statusText.textContent = i18n.t('statusFinalizing');

        // Stop captions & generate VTT/SRT
        const captions = captionGenerator.stop();
        const vttContent = captionGenerator.toVtt();
        const srtContent = captionGenerator.toSrt();
        const captionsText = captions.map(c => c.text).join(' ');

        // Complete video capture first to avoid dropping tail frames
        const result = await captureEngine.stopRecording();

        // Restore main program if it was hidden
        await window.qaAPI.setProgramHiddenState(false);

        if (result && result.arrayBuffer) {
          const defectData = window.BugReportGenerator.getFormData();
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
      } catch (err) {
        console.error('Error stopping recording:', err);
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
      const dataUrl = await captureEngine.captureScreenshot(livePreview);
      const defectData = window.BugReportGenerator.getFormData();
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

  // Drawing Overlay Trigger
  btnToggleDrawing.addEventListener('click', () => {
    window.qaAPI.toggleDrawingOverlay();
  });

  // Hotkey & Overlay Handlers
  window.qaAPI.onHotkeyTrigger((action) => {
    if (action === 'recordStop') toggleRecord();
    else if (action === 'pauseResume') btnPause.click();
    else if (action === 'screenshot') btnScreenshot.click();
  });

  window.qaAPI.onOverlayAction((action) => {
    if (action === 'recordStop' || action === 'stop') toggleRecord();
    else if (action === 'pauseResume') btnPause.click();
    else if (action === 'screenshot') btnScreenshot.click();
  });

  // Library Loader: Launches default application on Open, highlights in Explorer on Show, and deletes safely
  async function loadRecordingsLibrary() {
    if (!recordingsList) return;
    try {
      const items = await window.qaAPI.getRecordings();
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
              <button class="small-btn btn-open-file" data-index="${idx}" title="${i18n.t('ttOpenDefault')}">${i18n.t('btnOpen')}</button>
              <button class="small-btn btn-reveal-file" data-index="${idx}" title="${i18n.t('ttShowFolder')}">${i18n.t('btnShow')}</button>
              <button class="small-btn btn-delete-file delete-action-btn" data-index="${idx}" title="${i18n.t('ttDeleteFile')}">${i18n.t('btnDelete')}</button>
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

  // Initial load
  await refreshSources();
});
