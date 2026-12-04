const assert = require('assert');
const path = require('path');
const fs = require('fs');

console.log('================================================================');
console.log('TEST SUITE: VERIFYING GENERAL MENU SETTINGS & PREFERENCES FIX');
console.log('================================================================\n');

async function runTests() {
  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.message);
    }
  }

  // 1. StorageService persistence test
  test('1. StorageService saves and reloads all General preferences (Lang, Dir, QA toggles)', () => {
    const storageService = require('../src/main/services/storageService');
    
    const customGeneralConfig = {
      language: 'pt-BR',
      outputDirectory: 'C:\\Users\\ghoti\\Desktop\\CustomQAOutput',
      recording: {
        ...storageService.getConfig().recording,
        generateCaptions: false,
        hideDuringRecording: false
      },
      qa: {
        ...storageService.getConfig().qa,
        autoGenerateBugReport: false,
        includeSystemSpecs: false,
        generateCaptions: false
      }
    };

    const res = storageService.saveConfig(customGeneralConfig);
    assert.strictEqual(res.success, true, 'saveConfig must succeed');

    // Reload from disk
    const loaded = storageService.loadConfig();
    assert.strictEqual(loaded.language, 'pt-BR', 'Language must be pt-BR');
    assert.strictEqual(loaded.outputDirectory, 'C:\\Users\\ghoti\\Desktop\\CustomQAOutput', 'Output directory must match');
    assert.strictEqual(loaded.qa.autoGenerateBugReport, false, 'autoGenerateBugReport must be false');
    assert.strictEqual(loaded.qa.includeSystemSpecs, false, 'includeSystemSpecs must be false');
    assert.strictEqual(loaded.recording.generateCaptions, false, 'recording.generateCaptions must be false');
    assert.strictEqual(loaded.recording.hideDuringRecording, false, 'recording.hideDuringRecording must be false');
  });

  // 2. Verify app.js properly restores chkAutoDefectReport and chkIncludeTelemetry
  test('2. app.js code restores chkAutoDefectReport and chkIncludeTelemetry from config', () => {
    const appJs = fs.readFileSync(path.join(__dirname, '../src/renderer/js/app.js'), 'utf8');
    
    assert(appJs.includes('chkAutoDefectReport.checked = appConfig.qa?.autoGenerateBugReport !== false'),
      'app.js must restore chkAutoDefectReport from appConfig.qa.autoGenerateBugReport');
    assert(appJs.includes('chkIncludeTelemetry.checked = appConfig.qa?.includeSystemSpecs !== false'),
      'app.js must restore chkIncludeTelemetry from appConfig.qa.includeSystemSpecs');
    assert(appJs.includes('chkGenerateCaptions.checked = isCaptions'),
      'app.js must restore chkGenerateCaptions from config');
    assert(appJs.includes('chkHideDuringRecording.checked = appConfig.recording?.hideDuringRecording !== false'),
      'app.js must restore chkHideDuringRecording from config');
    assert(appJs.includes('inputOutputDir.value = appConfig.outputDirectory'),
      'app.js must restore inputOutputDir from config');
  });

  // 3. Verify synchronous config save on beforeunload
  test('3. Synchronous saveConfigSync is wired in preload, main, and beforeunload', () => {
    const preloadJs = fs.readFileSync(path.join(__dirname, '../src/preload/index.js'), 'utf8');
    assert(preloadJs.includes('saveConfigSync'), 'preload must expose saveConfigSync');

    const mainJs = fs.readFileSync(path.join(__dirname, '../src/main/index.js'), 'utf8');
    assert(mainJs.includes("ipcMain.on('config:saveSync'"), 'main/index.js must handle config:saveSync');

    const appJs = fs.readFileSync(path.join(__dirname, '../src/renderer/js/app.js'), 'utf8');
    assert(appJs.includes('window.qaAPI.saveConfigSync'), 'app.js beforeunload must call saveConfigSync');
  });

  // 4. Verify app.setName('QACaptureTool') enforces consistent userData path
  test('4. Consistent QACaptureTool userData path across main and storageService', () => {
    const mainJs = fs.readFileSync(path.join(__dirname, '../src/main/index.js'), 'utf8');
    assert(mainJs.includes("app.setName('QACaptureTool')"), 'main/index.js must set app.setName(QACaptureTool)');

    const storageJs = fs.readFileSync(path.join(__dirname, '../src/main/services/storageService.js'), 'utf8');
    assert(storageJs.includes("app.setName('QACaptureTool')"), 'storageService must set app.setName(QACaptureTool)');
  });

  // 5. Verify Language Change Synchronization across windows
  test('5. Language changes in General menu broadcast to all overlays', () => {
    const mainJs = fs.readFileSync(path.join(__dirname, '../src/main/index.js'), 'utf8');
    assert(mainJs.includes("newConfig.language"), 'config:save must check for newConfig.language');
    assert(mainJs.includes("win.webContents.send('app:languageChanged'"), 'config:save must broadcast app:languageChanged');
  });

  console.log(`\nResults: ${passed} / ${total} tests passed.`);
  if (passed === total) {
    console.log('GENERAL MENU PERSISTENCE FIX VERIFIED SUCCESSFULLY!');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
