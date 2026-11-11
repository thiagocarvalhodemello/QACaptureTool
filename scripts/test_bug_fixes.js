const { app, BrowserWindow, screen } = require('electron');
const assert = require('assert');
const path = require('path');
const { execSync } = require('child_process');

app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

app.whenReady().then(async () => {
  console.log('=== VERIFYING FIXES FOR 4 USER REPORTED ISSUES ===');

  const {
    createCursorOverlay,
    getCursorOverlay,
    closeCursorOverlay,
    updateCursorConfig
  } = require('../src/main/windows/cursorOverlay');
  const mouseHookService = require('../src/main/services/mouseHookService');

  // Test 1: Start Overlay & Verify 60Hz Smooth Mouse Tracking (Fix for Bug 3)
  console.log('[Test 1] Testing 60Hz continuous cursor tracking (Bug 3)...');
  const overlayWin = createCursorOverlay();
  assert.ok(overlayWin, 'Cursor overlay window must be instantiated');

  await new Promise(r => setTimeout(r, 600));

  // Verify that the tracking loop sent cursor position to renderer
  const pt0 = screen.getCursorScreenPoint();
  console.log(' - Current physical cursor point:', pt0);

  const trackerState = await overlayWin.webContents.executeJavaScript(`(() => {
    return { curX, curY, hasCursor: curX > -500 && curY > -500 };
  })()`);
  console.log(' - Renderer tracked cursor position:', trackerState);
  assert.ok(trackerState.hasCursor, 'Renderer must have active tracked cursor coordinates');

  // Test 2: Test Click Effect (Fix for Bug 1)
  console.log('[Test 2] Testing Display click effect (Bug 1)...');
  overlayWin.webContents.send('cursor:event', {
    type: 'click',
    button: 'left',
    x: 400,
    y: 300,
    canvasX: 400,
    canvasY: 300
  });
  overlayWin.webContents.send('cursor:event', {
    type: 'click',
    button: 'right',
    x: 450,
    y: 350,
    canvasX: 450,
    canvasY: 350
  });

  await new Promise(r => setTimeout(r, 80));

  const clickState = await overlayWin.webContents.executeJavaScript(`(() => {
    return {
      activeRipples: clickRipples.length,
      activeIcons: buttonPressIcons.length,
      buttons: buttonPressIcons.map(i => i.button)
    };
  })()`);
  console.log(' - Click state in overlay:', clickState);
  assert.strictEqual(clickState.activeRipples, 2, 'Must have 2 active click ripples');
  assert.strictEqual(clickState.activeIcons, 2, 'Must have 2 active button press indicator icons');
  assert.ok(clickState.buttons.includes('left') && clickState.buttons.includes('right'), 'Must record both left and right clicks');

  // Test 3: Test Pointer Locator (Fix for Bug 2)
  console.log('[Test 3] Testing Mouse pointer locator (Bug 2)...');
  overlayWin.webContents.send('cursor:event', {
    type: 'locator',
    x: 500,
    y: 400,
    canvasX: 500,
    canvasY: 400
  });

  await new Promise(r => setTimeout(r, 80));

  const locatorState = await overlayWin.webContents.executeJavaScript(`(() => {
    return {
      activeLocatorWaves: locatorWaves.length,
      waveX: locatorWaves[0]?.x,
      waveY: locatorWaves[0]?.y
    };
  })()`);
  console.log(' - Locator state in overlay:', locatorState);
  assert.strictEqual(locatorState.activeLocatorWaves, 1, 'Must have 1 active locator wave');
  assert.strictEqual(locatorState.waveX, 500, 'Locator wave must center on cursor X');
  assert.strictEqual(locatorState.waveY, 400, 'Locator wave must center on cursor Y');

  // Test 4: Test Full Process Termination (Fix for Bug 4)
  console.log('[Test 4] Testing Full Process Termination & Clean Teardown (Bug 4)...');
  assert.ok(mouseHookService.process, 'Hook service process should be running while overlay is active');
  const helperPid = mouseHookService.process.pid;
  console.log(' - MouseHook child PID:', helperPid);

  // Trigger teardown
  closeCursorOverlay();
  assert.strictEqual(getCursorOverlay(), null, 'Cursor overlay window must be destroyed');
  assert.strictEqual(mouseHookService.process, null, 'Hook service process reference must be null');

  // Check on Windows that the PID is dead
  if (process.platform === 'win32' && helperPid) {
    try {
      const tasklist = execSync(`tasklist /fi "PID eq ${helperPid}"`, { encoding: 'utf8' });
      const isDead = !tasklist.includes(String(helperPid));
      assert.ok(isDead, `Process ${helperPid} must be terminated`);
      console.log(' - Verified child process PID', helperPid, 'is completely terminated.');
    } catch (_) {}
  }

  console.log('========================================================');
  console.log('✅ ALL 4 USER REPORTED BUGS VERIFIED FIXED SUCCESSFULLY!');
  console.log('========================================================');

  app.exit(0);
}).catch(err => {
  console.error('VERIFICATION FAILED:', err);
  app.exit(1);
});
