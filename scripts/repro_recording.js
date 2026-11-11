// Reproduction harness: records the real screen from a HIDDEN window (like "hide during recording")
// Usage: electron scripts/repro_recording.js <mode> <seconds>
const { app, BrowserWindow, desktopCapturer, session, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const mode = process.argv[2] || 'rectangle';
const seconds = parseFloat(process.argv[3] || '6');

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(true));
  const sources = await desktopCapturer.getSources({ types: ['screen'] });
  const win = new BrowserWindow({
    show: true,
    webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false }
  });
  ipcMain.on('repro:hide', () => { console.log('main: hiding window'); process.env.HIDE_MODE === 'minimize' ? win.minimize() : win.hide(); });
  win.webContents.on('console-message', (_e, _lvl, msg) => console.log('[renderer]', msg));
  setTimeout(() => { console.log('REPRO TIMEOUT (pipeline hung)'); app.exit(2); }, (seconds + 25) * 1000);
  const blank = path.join(app.getPath('temp'), 'qacap_repro_blank.html');
  fs.writeFileSync(blank, '<html><body></body></html>');
  await win.loadFile(blank);
  const recorderSrc = fs.readFileSync(path.join(__dirname, '../src/renderer/js/recorder.js'), 'utf8');
  await win.webContents.executeJavaScript(recorderSrc + '\n;0');

  const result = await win.webContents.executeJavaScript(`(async () => {
    const eng = new CaptureEngine(null);
    eng.setTargetBounds({ x: 50, y: 50, width: 641, height: 401 });
    console.log('step: init stream');
    if (${JSON.stringify(process.env.SYNTHETIC === '1')}) {
      // Synthetic desktop-like source: frames produced by a timer, independent of window painting
      const gen = new MediaStreamTrackGenerator({ kind: 'video' });
      const writer = gen.writable.getWriter();
      const oc = new OffscreenCanvas(1280, 720); const octx = oc.getContext('2d');
      let n = 0; const t0 = performance.now();
      const isStatic = ${JSON.stringify(process.env.STATIC === '1')};
      setInterval(() => {
        if (isStatic && n >= 3) return; // static desktop: source only delivers frames when something changes
        octx.fillStyle = 'hsl(' + (n++ * 7 % 360) + ',70%,50%)'; octx.fillRect(0, 0, 1280, 720);
        const f = new VideoFrame(oc, { timestamp: Math.round((performance.now() - t0) * 1000) });
        writer.write(f);
      }, 33);
      eng.activeStream = new MediaStream([gen]);
      eng.captureMode = ${JSON.stringify(mode)};
    } else {
      await eng.initializeSourceStream(${JSON.stringify(sources[0].id)}, ${JSON.stringify(mode)}, { fps: 60 });
    }
    console.log('step: start recording');
    await eng.startRecording({ format: 'mp4', fps: 60, includeMic: false, includeSystem: false, mode: ${JSON.stringify(mode)} });
    console.log('step: recording, state=' + eng.mediaRecorder.state);
    // Mimic the app: hide/minimize the main window shortly after recording starts
    setTimeout(() => require('electron').ipcRenderer.send('repro:hide'), 500);
    await new Promise(r => setTimeout(r, ${seconds * 1000}));
    console.log('step: stopping, chunks=' + eng.recordedChunks.length + ' bytes=' + eng.estimatedBytes);
    const res = await eng.stopRecording();
    console.log('step: stopped');
    const probe = document.createElement('video'); probe.muted = true;
    probe.src = URL.createObjectURL(res.blob);
    await new Promise(r => { probe.onloadedmetadata = r; probe.onerror = r; setTimeout(r, 3000); });
    console.log('decoded dims: ' + probe.videoWidth + 'x' + probe.videoHeight);
    return { bytes: Array.from(new Uint8Array(res.arrayBuffer)), wall: res.durationSec, mime: res.mimeType };
  })()`);

  const out = path.join(__dirname, `../repro_${mode}.mp4`);
  fs.writeFileSync(out, Buffer.from(result.bytes));
  console.log(`REPRO mode=${mode} wall=${result.wall.toFixed(2)}s mime=${result.mime} file=${out} size=${result.bytes.length}`);
  app.exit(0);
});
