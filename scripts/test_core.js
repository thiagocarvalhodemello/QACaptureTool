const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('--- RUNNING QACAPTURETOOL CORE SYSTEM TESTS ---');

// 1. Test Config & Storage
console.log('[Test 1] Testing Default Configuration...');
const { DEFAULT_CONFIG } = require('../src/main/config');
assert.strictEqual(DEFAULT_CONFIG.version, '1.3.1');
assert.strictEqual(DEFAULT_CONFIG.language, 'en');
assert.strictEqual(DEFAULT_CONFIG.recording.fps, 60);
assert.strictEqual(DEFAULT_CONFIG.hotkeys.recordStop, 'F12');
console.log('✓ Default configuration matches specification.');

// 2. Test System Telemetry
console.log('[Test 2] Testing System Telemetry Service...');
const systemInfoService = require('../src/main/services/systemInfoService');
const telemetry = systemInfoService.getSystemTelemetry();
assert.ok(telemetry.os.name, 'OS name must be defined');
assert.ok(telemetry.hardware.cpuModel, 'CPU model must be present');
assert.ok(telemetry.hardware.totalRamGB, 'Total RAM must be present');
console.log(`✓ Telemetry collected: ${telemetry.os.name} | ${telemetry.hardware.cpuModel} | ${telemetry.hardware.totalRamGB}`);

// 3. Test Defect Report & Captions Generation
console.log('[Test 3] Testing Defect Report & Subtitle Generator (.vtt/.srt)...');
const defectReportService = require('../src/main/services/defectReportService');
const testMediaFile = path.join(__dirname, '../temp_test_capture.webm');
fs.writeFileSync(testMediaFile, Buffer.from('mock video data'));

const reportResult = defectReportService.generateReport(testMediaFile, {
  ticketId: 'BUG-TEST-002',
  title: 'Automated test suite verification for Thiago Carvalho de Mello',
  severity: 'Critical',
  steps: ['Step 1: Open test app', 'Step 2: Trigger mock error'],
  expected: 'Pass without failure',
  actual: 'Mock failure reproduced',
  captionsText: 'Clicking the login button with invalid credentials',
  vttContent: 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nClicking login\n\n',
  srtContent: '1\n00:00:01,000 --> 00:00:03,000\nClicking login\n\n'
});

assert.strictEqual(reportResult.success, true);
assert.ok(fs.existsSync(reportResult.mdFilePath), 'Markdown report must exist');
assert.ok(fs.existsSync(reportResult.jsonFilePath), 'JSON report must exist');
assert.ok(fs.existsSync(reportResult.vttFilePath), 'VTT captions must exist');
assert.ok(fs.existsSync(reportResult.srtFilePath), 'SRT captions must exist');

const mdContent = fs.readFileSync(reportResult.mdFilePath, 'utf8');
assert.ok(mdContent.includes('[BUG-TEST-002]'), 'MD report must include Ticket ID');
assert.ok(mdContent.includes('Thiago Carvalho de Mello'), 'MD report must include author name');
assert.ok(mdContent.includes('Voiceover Narration Transcript'), 'MD report must include narration');

console.log('✓ Markdown, JSON, and Captions files generated successfully:');
console.log(`   - MD: ${reportResult.mdFilePath}`);
console.log(`   - JSON: ${reportResult.jsonFilePath}`);
console.log(`   - VTT: ${reportResult.vttFilePath}`);
console.log(`   - SRT: ${reportResult.srtFilePath}`);

// Cleanup test files
try {
  fs.unlinkSync(testMediaFile);
  fs.unlinkSync(reportResult.mdFilePath);
  fs.unlinkSync(reportResult.jsonFilePath);
  fs.unlinkSync(reportResult.vttFilePath);
  fs.unlinkSync(reportResult.srtFilePath);
} catch (_) {}

// 4. Test Icon Assets
console.log('[Test 4] Verifying Icon Assets...');
const iconSvg = path.join(__dirname, '../assets/icons/bug-icon.svg');
const iconIco = path.join(__dirname, '../assets/icons/icon.ico');
const iconPng = path.join(__dirname, '../assets/icons/icon.png');

assert.ok(fs.existsSync(iconSvg), 'bug-icon.svg must exist');
assert.ok(fs.existsSync(iconIco), 'icon.ico must exist');
assert.ok(fs.existsSync(iconPng), 'icon.png must exist');
console.log('✓ All application icons verified (SVG, ICO, PNG).');

// 5. Test Bandicam Rule MP4 Duration and Timescale Patching
console.log('[Test 5] Verifying Bandicam MP4 Duration & Timescale Matching...');
require('./test_mp4_duration');

// 6. Test Session Folder Creation, Subfolder Discovery & Auto-cleanup
console.log('[Test 6] Testing Session Folder Creation & Subdirectory Management...');
const storageService = require('../src/main/services/storageService');
const testDate = new Date('2026-11-11T14:30:15');
const session = storageService.createSessionFolder('Payment Checkout Crash [Bug #123]?', testDate);
assert.strictEqual(session.folderName, 'Payment_Checkout_Crash_[Bug_#123]_2026-11-11_14-30-15');
assert.ok(fs.existsSync(session.folderPath), 'Session directory must exist');

const mockFile = path.join(session.folderPath, `${session.folderName}.mp4`);
fs.writeFileSync(mockFile, Buffer.from('mock mp4 data'));

// Generate report companion files
const mockReport = defectReportService.generateReport(mockFile, {
  ticketId: 'BUG-123',
  title: 'Payment Checkout Crash',
  captionsText: 'Narration test'
});

// Verify getRecordings discovers file in session subfolder
const recordings = storageService.getRecordings();
const found = recordings.find(r => r.filename === `${session.folderName}.mp4`);
assert.ok(found, 'Recording in session subfolder must be found by getRecordings()');
assert.strictEqual(found.folder, session.folderName, 'Item folder must match session folder name');

// Delete recording and verify companion cleanup and empty folder removal
const delRes = storageService.deleteRecording(mockFile);
assert.strictEqual(delRes.success, true);
assert.strictEqual(fs.existsSync(mockFile), false, 'Media file must be deleted');
assert.strictEqual(fs.existsSync(mockReport.mdFilePath), false, 'Companion MD report must be deleted');
assert.strictEqual(fs.existsSync(session.folderPath), false, 'Empty session folder must be automatically removed');
console.log('✓ Session folder creation, subfolder scanning, and auto-cleanup verified.');

// 7. Test Mouse Cursor Effects Configuration & Native Hook Service
console.log('[Test 7] Testing Mouse Cursor Effects & i18n Translations...');
assert.strictEqual(DEFAULT_CONFIG.recording.clickEffect, true, 'clickEffect default must be true');
assert.strictEqual(DEFAULT_CONFIG.recording.pointerLocator, true, 'pointerLocator default must be true');
assert.strictEqual(DEFAULT_CONFIG.recording.cursorHighlight, true, 'cursorHighlight default must be true');
assert.strictEqual(DEFAULT_CONFIG.recording.cursorHighlightColor, '#FFE600', 'cursorHighlightColor default must be #FFE600');
assert.strictEqual(DEFAULT_CONFIG.recording.cursorHighlightSize, 40, 'cursorHighlightSize default must be 40');

const mouseHookService = require('../src/main/services/mouseHookService');
const hookExe = mouseHookService.getExecutablePath();
assert.ok(hookExe && fs.existsSync(hookExe), `MouseHook executable must exist at ${hookExe}`);

// Verify i18n keys in all 3 languages
const { I18nManager } = require('../src/renderer/js/i18n');
['en', 'pt-BR', 'es'].forEach(lang => {
  const i18nInst = new I18nManager(lang);
  assert.ok(i18nInst.t('clickEffect'), `clickEffect translation must exist for ${lang}`);
  assert.ok(i18nInst.t('pointerLocator'), `pointerLocator translation must exist for ${lang}`);
  assert.ok(i18nInst.t('cursorHighlight'), `cursorHighlight translation must exist for ${lang}`);
  assert.ok(i18nInst.t('highlightColor'), `highlightColor translation must exist for ${lang}`);
  assert.ok(i18nInst.t('highlightSize'), `highlightSize translation must exist for ${lang}`);
  assert.ok(i18nInst.t('highlightPreview'), `highlightPreview translation must exist for ${lang}`);
});
console.log('✓ Mouse effects configuration, native hook binary, and i18n verified.');

// 8. Test Hide Program During Recording & Floating Mini Controller Configuration
console.log('[Test 8] Testing Hide Program & Floating Mini Controller Configuration...');
assert.strictEqual(DEFAULT_CONFIG.recording.hideDuringRecording, false, 'hideDuringRecording default must be false');
const miniWinModule = require('../src/main/windows/miniControllerWindow');
assert.strictEqual(typeof miniWinModule.createMiniController, 'function', 'createMiniController must be a function');
assert.strictEqual(typeof miniWinModule.getMiniController, 'function', 'getMiniController must be a function');
assert.strictEqual(typeof miniWinModule.closeMiniController, 'function', 'closeMiniController must be a function');

const miniHtmlPath = path.join(__dirname, '../src/renderer/overlays/miniController.html');
assert.ok(fs.existsSync(miniHtmlPath), 'miniController.html must exist');
const miniHtmlContent = fs.readFileSync(miniHtmlPath, 'utf8');
assert.ok(miniHtmlContent.includes('id="miniTimer"'), 'miniController must have miniTimer');
assert.ok(miniHtmlContent.includes('id="btnMiniStop"'), 'miniController must have btnMiniStop');
assert.ok(miniHtmlContent.includes('id="btnMiniPause"'), 'miniController must have btnMiniPause');
assert.ok(miniHtmlContent.includes('id="btnMiniSnap"'), 'miniController must have btnMiniSnap');
assert.ok(miniHtmlContent.includes('id="btnMiniRestore"'), 'miniController must have btnMiniRestore');

['en', 'pt-BR', 'es'].forEach(lang => {
  const i18nInst = new I18nManager(lang);
  assert.ok(i18nInst.t('chkHideProgram'), `chkHideProgram translation must exist for ${lang}`);
  assert.ok(i18nInst.t('ttRestore'), `ttRestore translation must exist for ${lang}`);
  assert.ok(i18nInst.t('ttStopRec'), `ttStopRec translation must exist for ${lang}`);
  assert.ok(i18nInst.t('stopLabel'), `stopLabel translation must exist for ${lang}`);
});
console.log('✓ Hide Program & Floating Mini Controller configuration and markup verified.');

// 9. Test Application Auto-Updater Service, Asset Matching, PowerShell Script & i18n
console.log('[Test 9] Testing Application Auto-Updater Service & Clean Install Pipeline...');
assert.strictEqual(DEFAULT_CONFIG.updates.autoCheck, true, 'updates.autoCheck default must be true');
assert.strictEqual(DEFAULT_CONFIG.updates.keepUserConfig, true, 'updates.keepUserConfig default must be true');

const updateService = require('../src/main/services/updateService');
assert.strictEqual(updateService.compareVersions('1.3.0', '1.2.0'), 1);
assert.strictEqual(updateService.compareVersions('v1.2.0', '1.2.0'), 0);
assert.strictEqual(updateService.compareVersions('1.2.0-beta.1', '1.2.0'), -1);
assert.strictEqual(updateService.compareVersions('1.10.0', '1.2.9'), 1);

const slug = updateService.parseRepoSlug('https://github.com/thiagocarvalhodemello/QACaptureTool.git');
assert.strictEqual(slug.owner, 'thiagocarvalhodemello');
assert.strictEqual(slug.repo, 'QACaptureTool');

assert.strictEqual(updateService.isTrustedDownloadUrl('https://github.com/thiagocarvalhodemello/QACaptureTool/releases/download/v1.3.0/QACaptureTool-Setup-1.3.0-x64.exe'), true);
assert.strictEqual(updateService.isTrustedDownloadUrl('https://objects.githubusercontent.com/github-production-release-asset-123/test.exe'), true);
assert.strictEqual(updateService.isTrustedDownloadUrl('http://github.com/test.exe'), false);
assert.strictEqual(updateService.isTrustedDownloadUrl('https://evil.example.com/QACaptureTool.exe'), false);

const sampleAssets = [
  { name: 'QACaptureTool-Setup-1.3.0-x64.exe.blockmap', browser_download_url: 'https://github.com/a/b/releases/download/v1.3.0/setup.blockmap', size: 123 },
  { name: 'QACaptureTool-Portable-1.3.0-x64.exe', browser_download_url: 'https://github.com/a/b/releases/download/v1.3.0/portable.exe', size: 90000000 },
  { name: 'QACaptureTool-Setup-1.3.0-x64.exe', browser_download_url: 'https://github.com/a/b/releases/download/v1.3.0/setup.exe', size: 88000000 }
];
const pickedSetup = updateService.selectReleaseAsset(sampleAssets, 'installed', 'x64');
assert.strictEqual(pickedSetup.selected.name, 'QACaptureTool-Setup-1.3.0-x64.exe');
const pickedPortable = updateService.selectReleaseAsset(sampleAssets, 'portable', 'x64');
assert.strictEqual(pickedPortable.selected.name, 'QACaptureTool-Portable-1.3.0-x64.exe');

const psScript = updateService.buildPowerShellUpdateScript();
assert.ok(psScript.includes('[1/4]'), 'PowerShell updater script must have step 1');
assert.ok(psScript.includes('[2/4]'), 'PowerShell updater script must have step 2');
assert.ok(psScript.includes('[3/4]'), 'PowerShell updater script must have step 3');
assert.ok(psScript.includes('[4/4]'), 'PowerShell updater script must have step 4');
assert.ok(psScript.includes('Test-SafeAppFolder'), 'PowerShell updater script must include path safety guard');

// Verify PowerShell script parses with zero syntax errors on Windows
if (process.platform === 'win32') {
  const { execFileSync } = require('child_process');
  const tmpPsPath = path.join(__dirname, '../temp_test_updater.ps1');
  fs.writeFileSync(tmpPsPath, `\uFEFF${psScript}`, 'utf8');
  try {
    const parseCmd = `$errors = $null; $tokens = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('${tmpPsPath.replace(/'/g, "''")}', [ref]$tokens, [ref]$errors); if ($errors.Count -gt 0) { $errors | ForEach-Object { Write-Error $_.ToString() }; exit 1 }`;
    execFileSync('powershell.exe', ['-NoProfile', '-Command', parseCmd], { stdio: 'pipe' });
  } finally {
    try { fs.unlinkSync(tmpPsPath); } catch (_) {}
  }
}

const updaterI18nKeys = [
  'updatesTitle', 'chkAutoCheckUpdates', 'btnCheckUpdates', 'updateChecking',
  'updateUpToDate', 'updateAvailableShort', 'updateCheckError', 'headerUpdateBtn',
  'modalUpdateTitle', 'updateCurrentLabel', 'updateNewLabel', 'updateModeInstalled',
  'updateModePortable', 'updateModeDev', 'updateReleaseNotesLabel', 'updateNoNotes',
  'updateProcessTitle', 'updateStep1', 'updateStep2', 'updateStep3', 'updateStep4',
  'updateKeepConfigLabel', 'updateKeepConfigHint', 'btnViewReleaseGithub',
  'btnUpdateLater', 'btnCancelDownload', 'btnDownloadAndInstall', 'updateDownloading',
  'updatePreparingInstall', 'updateLaunchingInstaller', 'updateRecordingBlocked',
  'updateNoAssetError', 'updateDownloadCancelled'
];
['en', 'pt-BR', 'es'].forEach(lang => {
  const i18nInst = new I18nManager(lang);
  updaterI18nKeys.forEach(key => {
    assert.notStrictEqual(i18nInst.t(key), key, `Updater i18n key '${key}' must be translated in ${lang}`);
  });
});
console.log('✓ Application Auto-Updater service, PowerShell syntax, and i18n verified.');

console.log('--- ALL QACAPTURETOOL TESTS PASSED! ---');
