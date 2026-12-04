const { app, BrowserWindow, screen } = require('electron');
const path = require('path');
const assert = require('assert');

app.whenReady().then(async () => {
  console.log('=== STARTING CLICK EFFECT PIPELINE VERIFICATION ===');
  const { createCursorOverlay, getCursorOverlay, updateCursorConfig, closeCursorOverlay } = require('../src/main/windows/cursorOverlay');
  const mouseHookService = require('../src/main/services/mouseHookService');

  // 1. Create Overlay
  console.log('[Step 1] Creating cursor overlay...');
  const win = createCursorOverlay();
  assert(win, 'cursorWindow must be created');

  win.webContents.once('did-finish-load', async () => {
    try {
      console.log('[Step 2] Overlay window loaded. Bounds:', win.getBounds());

      // Initial state check
      let state = await win.webContents.executeJavaScript(`
        ({
          clickRipplesCount: clickRipples.length,
          buttonPressIconsCount: buttonPressIcons.length,
          configClickEffect: config.clickEffect
        })
      `);
      console.log('[Step 2.1] Initial state in cursor renderer:', state);
      assert.strictEqual(state.clickRipplesCount, 0, 'Initially 0 ripples');
      assert.strictEqual(state.buttonPressIconsCount, 0, 'Initially 0 button press icons');

      // 3. Test Left Click simulation through mouseHookService
      console.log('[Step 3] Emitting Left Click via mouseHookService...');
      mouseHookService.emitEvent({ type: 'click', button: 'left' });

      await new Promise(r => setTimeout(r, 60));

      state = await win.webContents.executeJavaScript(`
        ({
          clickRipplesCount: clickRipples.length,
          lastRipple: clickRipples[clickRipples.length - 1],
          buttonPressIconsCount: buttonPressIcons.length,
          lastIcon: buttonPressIcons[buttonPressIcons.length - 1]
        })
      `);
      console.log('[Step 3.1] After Left Click:', state);
      assert.strictEqual(state.clickRipplesCount, 1, 'Should have 1 click ripple');
      assert.strictEqual(state.lastRipple.button, 'left', 'Ripple button should be left');
      assert.strictEqual(state.buttonPressIconsCount, 1, 'Should have 1 button press icon');
      assert.strictEqual(state.lastIcon.button, 'left', 'Icon button should be left');

      // 4. Test Right Click simulation
      console.log('[Step 4] Emitting Right Click via mouseHookService...');
      mouseHookService.emitEvent({ type: 'click', button: 'right' });

      await new Promise(r => setTimeout(r, 60));

      state = await win.webContents.executeJavaScript(`
        ({
          clickRipplesCount: clickRipples.length,
          lastRipple: clickRipples[clickRipples.length - 1],
          buttonPressIconsCount: buttonPressIcons.length,
          lastIcon: buttonPressIcons[buttonPressIcons.length - 1]
        })
      `);
      console.log('[Step 4.1] After Right Click:', state);
      assert.strictEqual(state.clickRipplesCount, 2, 'Should have 2 click ripples');
      assert.strictEqual(state.lastRipple.button, 'right', 'Ripple button should be right');
      assert.strictEqual(state.lastIcon.button, 'right', 'Icon button should be right');

      // 5. Test Disabling Click Effect
      console.log('[Step 5] Disabling clickEffect via updateCursorConfig...');
      updateCursorConfig({ clickEffect: false });

      await new Promise(r => setTimeout(r, 60));

      console.log('[Step 5.1] Emitting click while disabled...');
      const countBefore = (await win.webContents.executeJavaScript('clickRipples.length'));
      mouseHookService.emitEvent({ type: 'click', button: 'left' });

      await new Promise(r => setTimeout(r, 60));

      const countAfter = (await win.webContents.executeJavaScript('clickRipples.length'));
      assert.strictEqual(countAfter, countBefore, 'No new ripples should be created when clickEffect is disabled');
      console.log('[Step 5.2] Verified: No ripples created when disabled.');

      // 6. Test Re-enabling Click Effect
      console.log('[Step 6] Re-enabling clickEffect...');
      updateCursorConfig({ clickEffect: true });

      await new Promise(r => setTimeout(r, 60));

      mouseHookService.emitEvent({ type: 'click', button: 'left' });

      await new Promise(r => setTimeout(r, 60));

      const countReenabled = (await win.webContents.executeJavaScript('clickRipples.length'));
      assert(countReenabled > countAfter, 'Ripples should be created when re-enabled');
      console.log('[Step 6.1] Verified: Ripples created when re-enabled.');

      console.log('=== ALL CLICK EFFECT PIPELINE TESTS PASSED (6/6) ===');
      closeCursorOverlay();
      app.quit();
      process.exit(0);
    } catch (err) {
      console.error('Test assertion failed:', err);
      closeCursorOverlay();
      app.quit();
      process.exit(1);
    }
  });
});
