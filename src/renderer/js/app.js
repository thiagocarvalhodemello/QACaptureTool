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

  // Video & Audio Settings Elements
  const selFormat = document.getElementById('selFormat');
  const selFps = document.getElementById('selFps');
  const selBitrate = document.getElementById('selBitrate');
  const chkShowCursor = document.getElementById('chkShowCursor');
  const chkSysAudio = document.getElementById('chkSysAudio');
  const chkMicAudio = document.getElementById('chkMicAudio');
  const selMicDevice = document.getElementById('selMicDevice');

  // Load config
  let appConfig = await window.qaAPI.getConfig();

  // Initialize i18n
  const i18n = new window.I18nManager(appConfig.language || 'en');
  if (selLanguage) {
    selLanguage.value = appConfig.language || 'en';
  }
  i18n.applyTranslations();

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

  // Restore Video & Audio Settings values from config so user selections persist
  if (appConfig.recording) {
    if (selFormat && appConfig.recording.format) selFormat.value = appConfig.recording.format;
    if (selFps && appConfig.recording.fps) selFps.value = String(appConfig.recording.fps);
    if (selBitrate && appConfig.recording.videoBitrate) selBitrate.value = String(appConfig.recording.videoBitrate);
    if (chkShowCursor) chkShowCursor.checked = appConfig.recording.showCursor ?? true;
    if (chkSysAudio) chkSysAudio.checked = appConfig.recording.includeSystemAudio ?? true;
    if (chkMicAudio) chkMicAudio.checked = appConfig.recording.includeMicrophone ?? true;
  }

  // Language Change Listener
  selLanguage?.addEventListener('change', (e) => {
    const selectedLang = e.target.value;
    i18n.setLanguage(selectedLang);
  });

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
    const updatedConfig = {
      recording: {
        ...appConfig.recording,
        format: selFormat?.value || 'webm',
        fps: parseInt(selFps?.value || '30', 10),
        videoBitrate: parseInt(selBitrate?.value || '8000000', 10),
        showCursor: chkShowCursor?.checked ?? true,
        includeSystemAudio: chkSysAudio?.checked ?? true,
        includeMicrophone: chkMicAudio?.checked ?? true,
        selectedAudioInput: selMicDevice?.value || 'default'
      }
    };

    const res = await window.qaAPI.saveConfig(updatedConfig);
    if (res.success) {
      appConfig = { ...appConfig, recording: updatedConfig.recording };
      saveVideoAudioAlert.classList.remove('hidden');
      setTimeout(() => {
        saveVideoAudioAlert.classList.add('hidden');
      }, 3500);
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
      const fps = parseInt(selFps?.value || '30', 10);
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

  // REC / Stop Action
  async function toggleRecord() {
    if (!captureEngine.isRecording) {
      // START RECORDING
      try {
        const format = selFormat?.value || 'webm';
        const fps = parseInt(selFps?.value || '30', 10);
        const videoBitrate = parseInt(selBitrate?.value || '8000000', 10);
        const includeMic = chkMicAudio?.checked ?? true;
        const includeSystem = chkSysAudio?.checked ?? true;
        const shouldGenCaptions = chkGenerateCaptions?.checked ?? true;
        const shouldHide = chkHideDuringRecording?.checked ?? true;

        if (!selectedSource && currentMode !== 'audio') {
          await refreshSources();
        }

        // Start speech captions if enabled
        if (shouldGenCaptions && includeMic) {
          captionGenerator.start(i18n.getLanguage());
        }

        await captureEngine.startRecording({
          format,
          fps,
          videoBitrate,
          includeMic,
          includeSystem,
          mode: currentMode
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

        // Restore main program if it was hidden
        await window.qaAPI.setProgramHiddenState(false);

        // Stop captions & generate VTT/SRT
        const captions = captionGenerator.stop();
        const vttContent = captionGenerator.toVtt();
        const srtContent = captionGenerator.toSrt();
        const captionsText = captions.map(c => c.text).join(' ');

        const result = await captureEngine.stopRecording();
        if (result && result.arrayBuffer) {
          const defectData = window.BugReportGenerator.getFormData();
          defectData.captionsText = captionsText;
          defectData.vttContent = vttContent;
          defectData.srtContent = srtContent;

          const saveRes = await window.qaAPI.saveRecordingBuffer({
            arrayBuffer: result.arrayBuffer,
            extension: 'webm',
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

  // Library Loader with Delete Action
  async function loadRecordingsLibrary() {
    if (!recordingsList) return;
    try {
      const items = await window.qaAPI.getRecordings();
      if (!items || items.length === 0) {
        recordingsList.innerHTML = `
          <div class="empty-state">
            <p>${i18n.t('emptyLibraryTitle')}</p>
            <p class="sub">${i18n.t('emptyLibrarySub')}</p>
          </div>
        `;
        return;
      }

      recordingsList.innerHTML = items.map(item => {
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
                <div class="item-meta">${sizeMB} MB • ${dateStr}</div>
              </div>
            </div>
            <div class="item-actions">
              <button class="small-btn btn-open-file" data-path="${item.path.replace(/\\/g, '\\\\')}">${i18n.t('btnOpen')}</button>
              <button class="small-btn btn-reveal-file" data-path="${item.path.replace(/\\/g, '\\\\')}">${i18n.t('btnShow')}</button>
              <button class="small-btn btn-delete-file delete-action-btn" data-path="${item.path.replace(/\\/g, '\\\\')}">${i18n.t('btnDelete')}</button>
            </div>
          </div>
        `;
      }).join('');

      document.querySelectorAll('.btn-open-file').forEach(btn => {
        btn.addEventListener('click', () => window.qaAPI.openFile(btn.dataset.path));
      });
      document.querySelectorAll('.btn-reveal-file').forEach(btn => {
        btn.addEventListener('click', () => window.qaAPI.showInFolder(btn.dataset.path));
      });
      document.querySelectorAll('.btn-delete-file').forEach(btn => {
        btn.addEventListener('click', async () => {
          const filePath = btn.dataset.path;
          if (confirm(i18n.t('confirmDelete'))) {
            const res = await window.qaAPI.deleteRecording(filePath);
            if (res.success) {
              loadRecordingsLibrary();
            } else {
              alert('Error deleting recording: ' + res.error);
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
