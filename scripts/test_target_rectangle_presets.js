const assert = require('assert');
const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const {
  createSelectionOverlay,
  getSelectionOverlay,
  getSelectionTargetArea,
  closeSelectionOverlay
} = require('../src/main/windows/selectionOverlay');

app.whenReady().then(async () => {
  console.log('--- TESTING TARGET RECTANGLE PRESET SELECTION & CROPPING ---');

  const primaryDisplay = screen.getPrimaryDisplay();
  const workArea = primaryDisplay.workArea;
  const scale = primaryDisplay.scaleFactor || 1;
  console.log(`Display: ${primaryDisplay.bounds.width}x${primaryDisplay.bounds.height}, WorkArea: ${workArea.width}x${workArea.height}, Scale: ${scale}`);

  let receivedBounds = [];
  const onBoundsChange = (b) => {
    receivedBounds.push(b);
  };

  // Test 1: Initial creation default bounds
  const selWin = createSelectionOverlay(null, onBoundsChange);
  assert(selWin, 'Selection window must be created');
  const initialBounds = selWin.getBounds();
  const initialTarget = getSelectionTargetArea();

  console.log('Test 1: Initial window bounds:', initialBounds);
  console.log('Test 1: Initial target area:', initialTarget);

  assert(initialBounds.width < primaryDisplay.bounds.width || workArea.width < 400, 'Initial width must NOT cover full screen width');
  assert(initialBounds.height < primaryDisplay.bounds.height || workArea.height < 300, 'Initial height must NOT cover full screen height');
  assert.strictEqual(initialTarget.width, initialBounds.width);
  assert.strictEqual(initialTarget.height, initialBounds.height - 38);
  console.log('✓ Test 1 Passed: Initial bounds are centered and do not cover full screen.');

  // Test 2: Presets testing
  const presets = ['854x480', '800x600', '640x480', '640x360', 'square', '720p'];
  for (const p of presets) {
    let targetW = 854;
    let targetH = 480;

    switch (p) {
      case '1080p':
        targetW = scale > 1 ? Math.round(1920 / scale) : 1920;
        targetH = scale > 1 ? Math.round(1080 / scale) : 1080;
        break;
      case '720p':
      case '1280x720':
        targetW = scale > 1 ? Math.round(1280 / scale) : 1280;
        targetH = scale > 1 ? Math.round(720 / scale) : 720;
        break;
      case '480p':
      case '854x480':
        targetW = 854;
        targetH = 480;
        break;
      case '800x600':
        targetW = 800;
        targetH = 600;
        break;
      case '640x480':
        targetW = 640;
        targetH = 480;
        break;
      case '640x360':
        targetW = 640;
        targetH = 360;
        break;
      case 'square':
      case '600x600':
        targetW = 600;
        targetH = 600;
        break;
    }

    const maxW = Math.max(320, workArea.width - 40);
    const maxH = Math.max(200, workArea.height - 78);
    targetW = Math.min(targetW, maxW);
    targetH = Math.min(targetH, maxH);

    const newX = Math.round(workArea.x + (workArea.width - targetW) / 2);
    const newY = Math.round(workArea.y + (workArea.height - (targetH + 38)) / 2);

    selWin.setBounds({
      x: newX,
      y: newY,
      width: targetW,
      height: targetH + 38
    });

    const b = selWin.getBounds();
    const target = getSelectionTargetArea();
    console.log(`Preset '${p}': Window = ${b.width}x${b.height}, TargetArea = ${target.width}x${target.height} at (${target.x}, ${target.y})`);

    // Verify it does NOT cover full screen
    assert(target.width < primaryDisplay.bounds.width || workArea.width <= 320, `Preset ${p} must not occupy full screen width`);
    assert(target.height < primaryDisplay.bounds.height || workArea.height <= 200, `Preset ${p} must not occupy full screen height`);

    // Verify mathematical crop in recorder
    const screenW = primaryDisplay.bounds.width;
    const screenH = primaryDisplay.bounds.height;
    const vr = { x: 0, y: 0, width: Math.round(screenW * scale), height: Math.round(screenH * scale) };
    const sx = vr.width / screenW;
    const sy = vr.height / screenH;
    const even = (v) => Math.max(0, Math.floor(v / 2) * 2);

    const rawLeft = Math.max(0, target.x);
    const rawTop = Math.max(0, target.y);
    const rawRight = Math.min(screenW, target.x + target.width);
    const rawBottom = Math.min(screenH, target.y + target.height);

    const cropX = even(vr.x + rawLeft * sx);
    const cropY = even(vr.y + rawTop * sy);
    const cropW = even(Math.min((rawRight - rawLeft) * sx, vr.x + vr.width - cropX));
    const cropH = even(Math.min((rawBottom - rawTop) * sy, vr.y + vr.height - cropY));

    console.log(`   -> Output Video Crop: ${cropW}x${cropH} at (${cropX}, ${cropY}) [Full frame is ${vr.width}x${vr.height}]`);
    assert(cropW < vr.width, `Recorded width (${cropW}) must be smaller than full screen (${vr.width})`);
    assert(cropH < vr.height, `Recorded height (${cropH}) must be smaller than full screen (${vr.height})`);
  }
  console.log('✓ Test 2 Passed: All presets produce strictly sub-screen, correctly cropped recording regions.');

  closeSelectionOverlay();
  console.log('\n--- ALL TARGET RECTANGLE PRESET TESTS PASSED! ---');
  app.exit(0);
}).catch(err => {
  console.error('Test Failed:', err);
  app.exit(1);
});
