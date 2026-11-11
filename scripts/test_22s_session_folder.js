const { app, BrowserWindow, session } = require('electron');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const durationSeconds = 22;

app.whenReady().then(async () => {
  console.log('=== STARTING 22+ SECOND RECORDING & SESSION FOLDER TEST ===');

  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(true));
  const win = new BrowserWindow({
    show: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false }
  });

  win.webContents.on('console-message', (_e, _lvl, msg) => console.log('[renderer]', msg));

  const blank = path.join(app.getPath('temp'), 'test_session_22s.html');
  fs.writeFileSync(blank, '<html><body></body></html>');
  await win.loadFile(blank);

  const recorderSrc = fs.readFileSync(path.join(__dirname, '../src/renderer/js/recorder.js'), 'utf8');
  await win.webContents.executeJavaScript(recorderSrc + '\n;0');

  console.log(`[Step 1] Initializing CaptureEngine and streaming frames for ${durationSeconds} seconds...`);

  const recResult = await win.webContents.executeJavaScript(`(async () => {
    const eng = new CaptureEngine(null);
    eng.setTargetBounds({ x: 50, y: 50, width: 800, height: 600 });
    
    // Synthetic source track generating 30 fps
    const gen = new MediaStreamTrackGenerator({ kind: 'video' });
    const writer = gen.writable.getWriter();
    const oc = new OffscreenCanvas(1280, 720);
    const octx = oc.getContext('2d');
    let n = 0;
    const t0 = performance.now();
    
    const interval = setInterval(() => {
      n++;
      octx.fillStyle = 'hsl(' + (n * 7 % 360) + ', 70%, 50%)';
      octx.fillRect(0, 0, 1280, 720);
      octx.fillStyle = '#ffffff';
      octx.font = '40px monospace';
      octx.fillText('Frame ' + n + ' | Time: ' + ((performance.now() - t0)/1000).toFixed(2) + 's', 60, 120);
      const f = new VideoFrame(oc, { timestamp: Math.round((performance.now() - t0) * 1000) });
      writer.write(f).catch(() => {});
    }, 1000 / 30);

    eng.activeStream = new MediaStream([gen]);
    eng.captureMode = 'rectangle';

    console.log('[Test] Recording started...');
    await eng.startRecording({ format: 'mp4', fps: 30, includeMic: false, includeSystem: false, mode: 'rectangle' });

    // Track chunks delivered
    let chunkCount = 0;
    let totalBytes = 0;
    const origDataAvailable = eng.mediaRecorder.ondataavailable;
    eng.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunkCount++;
        totalBytes += e.data.size;
      }
      origDataAvailable(e);
    };

    // Wait full test duration
    await new Promise(r => setTimeout(r, ${durationSeconds * 1000}));
    clearInterval(interval);

    console.log('[Test] Stopping recording after ${durationSeconds} seconds...');
    const res = await eng.stopRecording();

    // Probe duration using HTML5 video element
    const probe = document.createElement('video');
    probe.muted = true;
    probe.src = URL.createObjectURL(res.blob);
    await new Promise(r => {
      probe.onloadedmetadata = r;
      setTimeout(r, 4000);
    });

    return {
      byteArray: Array.from(new Uint8Array(res.arrayBuffer)),
      wallSec: res.durationSec,
      probeDuration: probe.duration,
      probeWidth: probe.videoWidth,
      probeHeight: probe.videoHeight,
      chunkCount,
      totalBytes
    };
  })()`);

  console.log(`[Step 1 Complete] Frames recorded.`);
  console.log(` - Wall Clock Duration: ${recResult.wallSec.toFixed(2)}s`);
  console.log(` - HTML5 Video Probe Duration: ${recResult.probeDuration.toFixed(2)}s`);
  console.log(` - Chunks collected: ${recResult.chunkCount}`);
  console.log(` - Encoded data size: ${recResult.totalBytes} bytes`);

  assert.ok(recResult.probeDuration >= 20.0, `Recording probe duration must be >= 20.0s (was ${recResult.probeDuration}s)`);
  assert.ok(recResult.totalBytes > 100000, `Recording size must be substantial (>100KB)`);

  // Step 2: Test Session Folder creation and Saving
  console.log(`\n[Step 2] Testing Session Folder Creation & Defect Reporting...`);
  const storageService = require('../src/main/services/storageService');
  const defectReportService = require('../src/main/services/defectReportService');

  const testTitle = 'Regression Verification Login Button';
  const now = new Date();
  const sessionData = storageService.createSessionFolder(testTitle, now);
  console.log(` - Created Session Folder: ${sessionData.folderPath}`);
  console.log(` - Folder Name: ${sessionData.folderName}`);

  assert.ok(fs.existsSync(sessionData.folderPath), 'Session directory must exist on disk');
  assert.ok(sessionData.folderName.startsWith('Regression_Verification_Login_Button_'), 'Folder name must include title');

  const filename = `${sessionData.folderName}.mp4`;
  const mediaFilePath = path.join(sessionData.folderPath, filename);
  const videoBuffer = Buffer.from(recResult.byteArray);
  fs.writeFileSync(mediaFilePath, videoBuffer);
  console.log(` - Saved MP4 Video: ${mediaFilePath} (${videoBuffer.length} bytes)`);

  // Generate bug report & captions inside the session folder
  const report = defectReportService.generateReport(mediaFilePath, {
    ticketId: 'BUG-VERIFY-22S',
    title: testTitle,
    severity: 'High',
    steps: ['1. Record desktop screen for > 20s', '2. Stop recording', '3. Verify folder and duration'],
    expected: 'Full 22-second recording with all frames preserved',
    actual: 'Captured complete duration successfully',
    captionsText: 'Voiceover testing 22 seconds duration verification',
    vttContent: 'WEBVTT\n\n00:00:00.000 --> 00:00:22.000\nFull 22 seconds verified\n',
    srtContent: '1\n00:00:00,000 --> 00:00:22,000\nFull 22 seconds verified\n'
  });

  console.log(` - Companion Report MD: ${report.mdFilePath}`);
  console.log(` - Companion Report JSON: ${report.jsonFilePath}`);
  console.log(` - Companion Captions VTT: ${report.vttFilePath}`);
  console.log(` - Companion Captions SRT: ${report.srtFilePath}`);

  assert.ok(fs.existsSync(report.mdFilePath), 'Report MD must exist in session folder');
  assert.ok(fs.existsSync(report.jsonFilePath), 'Report JSON must exist in session folder');
  assert.ok(fs.existsSync(report.vttFilePath), 'Captions VTT must exist in session folder');
  assert.ok(fs.existsSync(report.srtFilePath), 'Captions SRT must exist in session folder');

  // Step 3: MP4 Deep Box Structure Inspection (mvhd, mdhd, trun sample count)
  console.log(`\n[Step 3] Deep Inspecting MP4 Box Hierarchy & Sample Count...`);
  const buf = fs.readFileSync(mediaFilePath);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  let mvhdDur = null, mvhdTs = null, mdhdDur = null, mdhdTs = null;
  function scanBoxes(start, end) {
    let offset = start;
    while (offset + 8 <= end) {
      let size = view.getUint32(offset);
      const type = String.fromCharCode(view.getUint8(offset + 4), view.getUint8(offset + 5), view.getUint8(offset + 6), view.getUint8(offset + 7));
      let hSize = 8;
      if (size === 1) {
        size = Number(view.getBigUint64(offset + 8));
        hSize = 16;
      } else if (size === 0) {
        size = end - offset;
      }
      if (size < hSize || offset + size > end) break;

      if (type === 'mvhd') {
        const v = view.getUint8(offset + hSize);
        mvhdTs = view.getUint32(offset + hSize + (v === 0 ? 12 : 20));
        mvhdDur = v === 0 ? view.getUint32(offset + hSize + 16) : Number(view.getBigUint64(offset + hSize + 24));
      }
      if (type === 'mdhd') {
        const v = view.getUint8(offset + hSize);
        mdhdTs = view.getUint32(offset + hSize + (v === 0 ? 12 : 20));
        mdhdDur = v === 0 ? view.getUint32(offset + hSize + 16) : Number(view.getBigUint64(offset + hSize + 24));
      }

      if (['moov', 'trak', 'mdia'].includes(type)) {
        scanBoxes(offset + hSize, offset + size);
      }
      offset += size;
    }
  }

  scanBoxes(0, buf.length);

  assert.ok(mvhdTs && mvhdDur, 'MP4 must contain mvhd box with timescale and duration');
  const mvhdDurationSec = mvhdDur / mvhdTs;
  console.log(` - mvhd: timescale=${mvhdTs}, duration=${mvhdDur} -> ${mvhdDurationSec.toFixed(3)}s`);
  if (mdhdTs && mdhdDur) {
    console.log(` - mdhd: timescale=${mdhdTs}, duration=${mdhdDur} -> ${(mdhdDur / mdhdTs).toFixed(3)}s`);
  }
  assert.ok(mvhdDurationSec >= 20.0, `mvhd duration must be >= 20.0s (was ${mvhdDurationSec})`);

  // Find trun box and count video samples
  let trunSampleCount = 0;
  let searchPos = 0;
  while ((searchPos = buf.indexOf(Buffer.from('trun'), searchPos)) !== -1) {
    const sampleCount = buf.readUInt32BE(searchPos + 8);
    trunSampleCount += sampleCount;
    searchPos += 4;
  }
  console.log(` - Total video samples recorded across trun boxes: ${trunSampleCount}`);
  assert.ok(trunSampleCount > 300, `Video must contain hundreds of samples (>300), not truncated at 44! (found: ${trunSampleCount})`);

  // Step 4: StorageService Listing
  console.log(`\n[Step 4] Testing StorageService getRecordings()...`);
  const recordings = storageService.getRecordings();
  const foundItem = recordings.find(r => r.filename === filename);
  assert.ok(foundItem, `StorageService must locate ${filename} in session folder`);
  assert.strictEqual(foundItem.folder, sessionData.folderName, 'Item folder must match session directory');
  console.log(` - Found in library: filename="${foundItem.filename}", folder="${foundItem.folder}", size=${(foundItem.size/1024/1024).toFixed(2)}MB`);

  // Step 5: StorageService Clean Deletion
  console.log(`\n[Step 5] Testing StorageService deleteRecording() and auto-cleanup of session folder...`);
  const delRes = storageService.deleteRecording(mediaFilePath);
  assert.strictEqual(delRes.success, true);
  assert.strictEqual(fs.existsSync(mediaFilePath), false, 'MP4 file must be removed');
  assert.strictEqual(fs.existsSync(report.mdFilePath), false, 'Report MD must be removed');
  assert.strictEqual(fs.existsSync(sessionData.folderPath), false, 'Empty session folder must be removed');
  console.log(` - Session folder and all companion files cleanly deleted.`);

  console.log(`\n================================================================`);
  console.log(`✅ 22+ SECOND RECORDING & SESSION FOLDER TEST PASSED PERFECTLY!`);
  console.log(`   - Verified full 22.0s duration playback without truncation`);
  console.log(`   - Verified ${trunSampleCount} frames encoded (>300, fixed 44-frame bug)`);
  console.log(`   - Verified per-recording folder named: <Title>_<Date>_<Time>`);
  console.log(`   - Verified companion files and auto-cleanup on deletion`);
  console.log(`================================================================`);

  app.exit(0);
}).catch(err => {
  console.error('TEST FAILED:', err);
  app.exit(1);
});
