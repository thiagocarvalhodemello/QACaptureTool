const { app, BrowserWindow, screen } = require('electron');
const assert = require('assert');
const path = require('path');

app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

app.whenReady().then(async () => {
  console.log('=== TESTING MOUSE EFFECTS OVERLAY & CANVAS RENDERING ===');

  const {
    createCursorOverlay,
    getCursorOverlay,
    closeCursorOverlay,
    updateCursorConfig
  } = require('../src/main/windows/cursorOverlay');

  // Step 1: Create Overlay
  console.log('[Step 1] Creating Cursor Overlay...');
  const cursorWin = createCursorOverlay();
  assert.ok(cursorWin, 'Cursor overlay window must be instantiated');
  assert.strictEqual(cursorWin.isAlwaysOnTop(), true, 'Cursor overlay must be always on top');

  await new Promise(r => setTimeout(r, 600));

  // Step 2: Test configuration updates
  console.log('[Step 2] Updating Cursor Configuration...');
  updateCursorConfig({
    clickEffect: true,
    pointerLocator: true,
    cursorHighlight: true,
    cursorHighlightColor: '#00E5FF',
    cursorHighlightSize: 55
  });

  // Step 3: Dispatch simulated events to canvas
  console.log('[Step 3] Dispatching simulated cursor events (Move, Left Click, Right Click, Locator)...');
  cursorWin.webContents.send('cursor:event', { type: 'move', canvasX: 250, canvasY: 250, x: 250, y: 250 });
  await new Promise(r => setTimeout(r, 50));

  cursorWin.webContents.send('cursor:event', { type: 'click', button: 'left', canvasX: 250, canvasY: 250, x: 250, y: 250 });
  await new Promise(r => setTimeout(r, 50));

  cursorWin.webContents.send('cursor:event', { type: 'click', button: 'right', canvasX: 300, canvasY: 300, x: 300, y: 300 });
  await new Promise(r => setTimeout(r, 50));

  cursorWin.webContents.send('cursor:event', { type: 'locator', canvasX: 250, canvasY: 250, x: 250, y: 250 });
  await new Promise(r => setTimeout(r, 50));

  // Step 4: Inspect canvas rendering state
  const state = await cursorWin.webContents.executeJavaScript(`(() => {
    return {
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      curX,
      curY,
      configHighlight: config.cursorHighlight,
      configHighlightColor: config.cursorHighlightColor,
      configHighlightSize: config.cursorHighlightSize,
      activeRipples: clickRipples.length,
      activeButtonIcons: buttonPressIcons.length,
      activeLocatorWaves: locatorWaves.length,
      firstRippleButton: clickRipples[0]?.button,
      firstIconButton: buttonPressIcons[0]?.button
    };
  })()`);

  console.log('Renderer state:', JSON.stringify(state, null, 2));

  assert.strictEqual(state.configHighlight, true, 'Cursor highlight must be enabled');
  assert.strictEqual(state.configHighlightColor, '#00E5FF', 'Highlight color must match config');
  assert.strictEqual(state.configHighlightSize, 55, 'Highlight size must match config');
  assert.ok(state.activeRipples >= 1, 'Click ripples must be active in renderer');
  assert.ok(state.activeButtonIcons >= 1, 'Button press icons must be active in renderer');
  assert.ok(state.activeLocatorWaves >= 1, 'Locator waves must be active in renderer');
  console.log('✓ Canvas elements, ripples, button icons, and locator waves verified!');

  // Step 5: Clean Teardown
  console.log('[Step 5] Cleaning teardown...');
  closeCursorOverlay();
  assert.strictEqual(getCursorOverlay(), null, 'Cursor overlay must be closed and nulled');
  console.log('✓ Teardown verified.');

  console.log('=== ALL MOUSE EFFECTS TESTS PASSED SUCCESSFULLY! ===');
  app.exit(0);
}).catch(err => {
  console.error('TEST FAILED:', err);
  app.exit(1);
});
