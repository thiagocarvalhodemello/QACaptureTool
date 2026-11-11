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

  // Audio Meters
  const audioMeter = new window.AudioMeterManager('sysVuFill', 'micVuFill');
  const captureEngine = new window.CaptureEngine(audioMeter);

  let appConfig = await window.qaAPI.getConfig();
  let currentMode = 'screen';
  let availableSources = [];
  let selectedSource = null;

  // Initialize output dir input
  if (inputOutputDir) {
    inputOutputDir.value = appConfig.outputDirectory;
  }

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
        // Launch Bandicam-style floating rectangle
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

      availableSources.forEach((src, idx) => {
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
      const fps = parseInt(document.getElementById('selFps')?.value || '30', 10);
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
        const format = document.getElementById('selFormat')?.value || 'webm';
        const fps = parseInt(document.getElementById('selFps')?.value || '30', 10);
        const videoBitrate = parseInt(document.getElementById('selBitrate')?.value || '8000000', 10);
        const includeMic = document.getElementById('chkMicAudio')?.checked ?? true;
        const includeSystem = document.getElementById('chkSysAudio')?.checked ?? true;

        if (!selectedSource && currentMode !== 'audio') {
          await refreshSources();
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
        });

        // UI state: Recording
        btnRec.classList.add('recording');
        recBtnLabel.textContent = 'STOP';
        btnPause.disabled = false;
        statusBadge.className = 'status-badge status-recording';
        statusText.textContent = 'RECORDING ACTIVE';
      } catch (err) {
        console.error('Failed to start recording:', err);
        alert('Could not start recording: ' + err.message);
      }
    } else {
      // STOP RECORDING
      try {
        statusText.textContent = 'FINALIZING...';
        const result = await captureEngine.stopRecording();
        if (result && result.arrayBuffer) {
          const defectData = window.BugReportGenerator.getFormData();
          const saveRes = await window.qaAPI.saveRecordingBuffer({
            arrayBuffer: result.arrayBuffer,
            extension: 'webm',
            defectData
          });

          if (saveRes.success) {
            statusBadge.className = 'status-badge status-ready';
            statusText.textContent = 'RECORDING SAVED';
            displayTimecode.textContent = '00:00:00';
            displayFileSize.textContent = '0.00 MB';
            setTimeout(() => {
              statusText.textContent = 'STANDBY / READY';
            }, 3000);
            loadRecordingsLibrary();
          }
        }

        btnRec.classList.remove('recording');
        recBtnLabel.textContent = 'REC';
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
      statusText.textContent = 'PAUSED';
      btnPause.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
    } else {
      captureEngine.resumeRecording();
      statusBadge.className = 'status-badge status-recording';
      statusText.textContent = 'RECORDING ACTIVE';
      btnPause.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    }
  });

  // Screenshot Action
  btnScreenshot.addEventListener('click', async () => {
    try {
      const dataUrl = await captureEngine.captureScreenshot(livePreview);
      const defectData = window.BugReportGenerator.getFormData();
      const res = await window.qaAPI.saveScreenshotBuffer({ dataUrl, defectData });
      if (res.success) {
        statusText.textContent = 'SCREENSHOT CAPTURED';
        setTimeout(() => {
          statusText.textContent = captureEngine.isRecording ? 'RECORDING ACTIVE' : 'STANDBY / READY';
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
    if (action === 'recordStop') toggleRecord();
    else if (action === 'screenshot') btnScreenshot.click();
  });

  // Library Loader
  async function loadRecordingsLibrary() {
    if (!recordingsList) return;
    try {
      const items = await window.qaAPI.getRecordings();
      if (!items || items.length === 0) {
        recordingsList.innerHTML = `
          <div class="empty-state">
            <p>No recordings found in the output directory yet.</p>
            <p class="sub">Record a video or capture a screenshot to populate your QA evidence library.</p>
          </div>
        `;
        return;
      }

      recordingsList.innerHTML = items.map(item => {
        let badgeClass = 'badge-video';
        if (['png', 'jpg'].includes(item.type)) badgeClass = 'badge-image';
        else if (['md', 'json'].includes(item.type)) badgeClass = 'badge-doc';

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
              <button class="small-btn btn-open-file" data-path="${item.path.replace(/\\/g, '\\\\')}">Open</button>
              <button class="small-btn btn-reveal-file" data-path="${item.path.replace(/\\/g, '\\\\')}">Show</button>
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
    } catch (err) {
      console.error('Error loading library:', err);
    }
  }

  btnRefreshLibrary?.addEventListener('click', loadRecordingsLibrary);

  // Initial load
  await refreshSources();
});
