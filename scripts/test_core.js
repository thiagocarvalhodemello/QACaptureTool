const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('--- RUNNING QACAPTURETOOL CORE SYSTEM TESTS ---');

// 1. Test Config & Storage
console.log('[Test 1] Testing Default Configuration...');
const { DEFAULT_CONFIG } = require('../src/main/config');
assert.strictEqual(DEFAULT_CONFIG.version, '1.7.1');
assert.strictEqual(DEFAULT_CONFIG.language, 'en');
assert.strictEqual(DEFAULT_CONFIG.theme, 'light');
assert.strictEqual(DEFAULT_CONFIG.fontFamily, 'modern-sans');
assert.strictEqual(DEFAULT_CONFIG.recording.fps, 60);
assert.strictEqual(DEFAULT_CONFIG.recording.includeMicrophone, false);
assert.strictEqual(DEFAULT_CONFIG.recording.includeSystemAudio, false);
assert.strictEqual(DEFAULT_CONFIG.recording.generateCaptions, false);
assert.strictEqual(DEFAULT_CONFIG.recording.showCursor, false);
assert.strictEqual(DEFAULT_CONFIG.recording.clickEffect, false);
assert.strictEqual(DEFAULT_CONFIG.recording.pointerLocator, false);
assert.strictEqual(DEFAULT_CONFIG.recording.cursorHighlight, false);
assert.strictEqual(DEFAULT_CONFIG.qa.autoGenerateBugReport, false);
assert.strictEqual(DEFAULT_CONFIG.qa.includeSystemSpecs, false);
assert.strictEqual(DEFAULT_CONFIG.qa.includeTelemetry, false);
assert.strictEqual(DEFAULT_CONFIG.qa.generateCaptions, false);
assert.strictEqual(DEFAULT_CONFIG.googleDrive.connected, false);
assert.strictEqual(DEFAULT_CONFIG.googleDrive.sharePublicByDefault, false);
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
assert.strictEqual(DEFAULT_CONFIG.recording.clickEffect, false, 'clickEffect default must be false');
assert.strictEqual(DEFAULT_CONFIG.recording.pointerLocator, false, 'pointerLocator default must be false');
assert.strictEqual(DEFAULT_CONFIG.recording.cursorHighlight, false, 'cursorHighlight default must be false');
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
assert.ok(psScript.includes('Test-IsAdmin'), 'PowerShell updater script must check administrator elevation');
assert.ok(psScript.includes('taskkill.exe'), 'PowerShell updater script must include process tree cleanup');
assert.ok(psScript.includes('explorer.exe'), 'PowerShell updater script must relaunch app in user session when elevated');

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

// 10. Test Barcode Generator & QR Code Generator Engines + i18n
console.log('[Test 10] Testing Barcode & QR Code Generators...');
const BarcodeGenerator = require('../src/renderer/js/barcodeGenerator');
const QrCodeGenerator = require('../src/renderer/js/qrCodeGenerator');

// Barcode tests
assert.strictEqual(BarcodeGenerator.computeCheckDigit('EAN13', '789100031550'), '7', 'EAN-13 check digit must match');
const eanEncoded = BarcodeGenerator.encode('EAN13', '789100031550');
assert.strictEqual(eanEncoded.valid, true);
assert.strictEqual(eanEncoded.normalizedValue, '7891000315507');
assert.strictEqual(eanEncoded.bits.length, 95, 'EAN-13 must produce 95 modules');

BarcodeGenerator.FORMATS.forEach((fmt) => {
  const sampleVal = BarcodeGenerator.generateRandomValue(fmt.id);
  const res = BarcodeGenerator.encode(fmt.id, sampleVal);
  assert.strictEqual(res.valid, true, `Barcode format ${fmt.id} must encode random value '${sampleVal}': ${res.error}`);
  assert.ok(res.bits.length > 20, `Barcode format ${fmt.id} must output bit bars`);
});

[0, 90, 180, 270].forEach((rot) => {
  const svg = BarcodeGenerator.renderToSvg(eanEncoded, { rotation: rot, showText: true });
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Barcode SVG rotation ${rot} must be valid SVG`);
});

// QR Code tests
assert.strictEqual(QrCodeGenerator.crc16CcittFalse('123456789'), '29B1', 'CRC16-CCITT-FALSE standard vector must match');

['L', 'M', 'Q', 'H'].forEach((ecc) => {
  const qrSmall = QrCodeGenerator.encode('https://github.com/thiagocarvalhodemello/QACaptureTool', ecc);
  assert.strictEqual(qrSmall.valid, true, `QR encode must succeed for ECC ${ecc}`);
  assert.strictEqual(qrSmall.size, qrSmall.version * 4 + 17);
  // Top-left 7x7 finder center (3,3) is dark and separator (7,0) is light
  assert.strictEqual(qrSmall.modules[3][3], true, 'Finder center must be dark');
  assert.strictEqual(qrSmall.modules[0][7], false, 'Finder separator must be light');
});

// Exercise Version >= 7 (requires version info bits)
const longPayload = 'QACaptureTool-QR-Test-'.repeat(10);
const qrLarge = QrCodeGenerator.encode(longPayload, 'M');
assert.strictEqual(qrLarge.valid, true);
assert.ok(qrLarge.version >= 7, `Long payload must use QR version >= 7 (got v${qrLarge.version})`);

const qrSvg = QrCodeGenerator.renderToSvg(qrLarge, { margin: 4, caption: 'QA Test' });
assert.ok(qrSvg.includes('<svg') && qrSvg.includes('QA Test'), 'QR SVG output must include markup and caption');

// Payload builders
assert.strictEqual(QrCodeGenerator.buildTextPayload({ text: '  hello  ' }), 'hello');
const wifi = QrCodeGenerator.buildWifiPayload({ ssid: 'QA;Net', password: 'secret', encryption: 'WPA', hidden: true });
assert.strictEqual(wifi, 'WIFI:T:WPA;S:QA\\;Net;P:secret;H:true;;');

const pix = QrCodeGenerator.buildPixPayload({
  key: '12345678909',
  merchantName: 'João Teste QA',
  merchantCity: 'São Paulo',
  amount: '49.90',
  txid: 'QA123'
});
assert.ok(pix.startsWith('000201'), 'Pix payload must start with EMV version 01');
assert.ok(pix.includes('br.gov.bcb.pix'), 'Pix payload must include BCB GUI');
assert.ok(pix.includes('540549.90'), 'Pix payload must format amount cleanly');
const pixWithoutCrc = pix.slice(0, -4);
const pixCrc = pix.slice(-4);
assert.strictEqual(pixCrc, QrCodeGenerator.crc16CcittFalse(pixWithoutCrc), 'Pix CRC-16 checksum must match');

assert.ok(QrCodeGenerator.buildVCardPayload({ name: 'Ana QA', phone: '+5511999998888' }).includes('BEGIN:VCARD'));
assert.strictEqual(QrCodeGenerator.buildWhatsAppPayload({ phone: '+55 (11) 99999-8888', message: 'Oi' }), 'https://wa.me/5511999998888?text=Oi');
assert.strictEqual(QrCodeGenerator.buildEmailPayload({ to: 'qa@test.com', subject: 'Bug' }), 'mailto:qa@test.com?subject=Bug');

const codeGenI18nKeys = [
  'navGenerators', 'navSubPerson', 'navSubCompany', 'navSubBarcode', 'navSubQrCode',
  'navBarcodeGen', 'navQrCodeGen', 'bcTitle', 'bcFormatLabel', 'bcBtnRandom',
  'bcBtnDownloadPng', 'bcBtnDownloadSvg', 'qrTitle', 'qrTypeText', 'qrTypeWifi',
  'qrTypePix', 'qrTypeVcard', 'qrTypeWhatsapp', 'qrTypeEmail', 'qrBtnCopyPayload',
  'qrBtnDownloadPng', 'qrBtnDownloadSvg', 'cgCopied'
];
const indexHtmlContent = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
assert.ok(indexHtmlContent.includes('id="navGroupGenerators"'), 'index.html must include unified generators navGroupGenerators');
assert.ok(indexHtmlContent.includes('id="navSubmenuGenerators"'), 'index.html must include generators submenu container');
assert.ok(indexHtmlContent.includes('id="bcSplitResizer"'), 'index.html must include draggable split resizer for Barcode generator');
assert.ok(indexHtmlContent.includes('id="qrSplitResizer"'), 'index.html must include draggable split resizer for QR Code generator');
const modalUpdateStart = indexHtmlContent.indexOf('id="modalAppUpdate"');
const modalBodyEndInUpdate = indexHtmlContent.indexOf('id="chkUpdateKeepConfig"');
const progressPosInUpdate = indexHtmlContent.indexOf('id="updateProgressContainer"');
const footerPosInUpdate = indexHtmlContent.indexOf('id="btnOpenUpdateRelease"');
const closingBodyPos = indexHtmlContent.indexOf('</div>', indexHtmlContent.indexOf('data-i18n="updateKeepConfigHint"')) + 6;
assert.ok(
  modalUpdateStart !== -1 && modalBodyEndInUpdate !== -1 && progressPosInUpdate > closingBodyPos && progressPosInUpdate < footerPosInUpdate,
  'updateProgressContainer must be pinned outside scrollable modal-body and above modal-footer'
);
['en', 'pt-BR', 'es'].forEach(lang => {
  const i18nInst = new I18nManager(lang);
  codeGenI18nKeys.forEach(key => {
    assert.notStrictEqual(i18nInst.t(key), key, `CodeGen i18n key '${key}' must be translated in ${lang}`);
  });
});
console.log('✓ Barcode & QR Code generators, Pix CRC-16, SVG renderers, and i18n verified.');

// 11. Test Test Mass Data Manager (1-per-line QA lists) & i18n
console.log('[Test 11] Testing Test Mass Data Manager...');
assert.ok(DEFAULT_CONFIG.testMass && Array.isArray(DEFAULT_CONFIG.testMass.categories), 'DEFAULT_CONFIG.testMass must exist');
assert.strictEqual(DEFAULT_CONFIG.testMass.categories.length, 4, 'Must have 4 default test mass categories');

const TestMassManager = require('../src/renderer/js/testMassManager');
const parsedPlain = TestMassManager.parseLines('  Cliente 1 \n\n Cliente 2\r\nProduto X | 7891000315507\n');
assert.strictEqual(parsedPlain.length, 3);
assert.strictEqual(parsedPlain[2].label, '');
assert.strictEqual(parsedPlain[2].value, 'Produto X | 7891000315507');

const parsedSplit = TestMassManager.parseLines('Produto X | 7891000315507\nVIP\t998877\nSimples', { splitLabel: true });
assert.strictEqual(parsedSplit[0].label, 'Produto X');
assert.strictEqual(parsedSplit[0].value, '7891000315507');
assert.strictEqual(parsedSplit[1].label, 'VIP');
assert.strictEqual(parsedSplit[1].value, '998877');
assert.strictEqual(parsedSplit[2].label, '');
assert.strictEqual(parsedSplit[2].value, 'Simples');

const dedup = TestMassManager.deduplicateText('A\nB\nA\nC\nB\n');
assert.strictEqual(dedup.removedCount, 2);
assert.strictEqual(dedup.text, 'A\nB\nC');

const usedSet = new Set(['7891000315507']);
assert.strictEqual(TestMassManager.filterItems(parsedSplit, { status: 'pending', usedSet }).length, 2);
assert.strictEqual(TestMassManager.filterItems(parsedSplit, { status: 'used', usedSet }).length, 1);
assert.strictEqual(TestMassManager.filterItems(parsedSplit, { query: 'vip', usedSet }).length, 1);
assert.strictEqual(TestMassManager.getNextUnusedItem(parsedSplit, usedSet).value, '998877');
assert.strictEqual(TestMassManager.getNextUnusedItem(parsedSplit, new Set(['7891000315507', '998877', 'Simples'])), null);

const removedLine = TestMassManager.removeLineAtIndex('Um\nDois\nTres', 1);
assert.strictEqual(removedLine, 'Um\nTres');

const newCat = TestMassManager.createCategory('Cupons QA', ['clientes', 'cupons-qa']);
assert.strictEqual(newCat.id, 'cupons-qa-2');

const reordered = TestMassManager.reorderCategories(
  [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
  'a',
  'c'
);
assert.deepStrictEqual(reordered.map(c => c.id), ['b', 'c', 'a'], 'reorderCategories must move category forward');
const reorderedBack = TestMassManager.reorderCategories(reordered, 'a', 'b');
assert.deepStrictEqual(reorderedBack.map(c => c.id), ['a', 'b', 'c'], 'reorderCategories must move category backward');

assert.ok(indexHtmlContent.includes('id="tab-test-mass"'), 'index.html must include tab-test-mass');
assert.ok(indexHtmlContent.includes('data-tab="test-mass"'), 'index.html must include top-level test-mass nav button');
assert.ok(indexHtmlContent.includes('id="tmInlineCatEditor"'), 'index.html must include Electron-safe inline category editor');
assert.ok(indexHtmlContent.includes('id="tmSplitResizer"'), 'index.html must include draggable split resizer for Test Mass panels');

// Verify data-tab="test-mass" is above #navGroupGenerators and outside #navSubmenuGenerators
const sidebarStart = indexHtmlContent.indexOf('id="appSidebar"');
const sidebarEnd = indexHtmlContent.indexOf('id="tab-home"');
const sidebarBlock = indexHtmlContent.slice(sidebarStart, sidebarEnd);
const testMassNavIdx = sidebarBlock.indexOf('data-tab="test-mass"');
const genGroupIdx = sidebarBlock.indexOf('id="navGroupGenerators"');
assert.ok(testMassNavIdx !== -1 && genGroupIdx !== -1 && testMassNavIdx < genGroupIdx, 'Massa de Teste menu must be positioned above Geradores');

const tmI18nKeys = [
  'navTestMass', 'navSubTestMass', 'tmTitle', 'tmDesc', 'tmBtnNewList',
  'tmBtnRenameList', 'tmBtnDeleteList', 'tmPromptNewList', 'tmPromptRenameList',
  'tmBtnSaveCat', 'tmInputLabel', 'tmSplitLabel', 'tmBtnDedupe', 'tmBtnImport',
  'tmBtnClear', 'tmPreviewTitle', 'tmBtnCopyNext', 'tmBtnResetUsed',
  'tmFilterAll', 'tmFilterPending', 'tmFilterUsed', 'tmUsedLabel', 'tmItemsLabel',
  'tmResizerTooltip', 'tmDragReorderHint'
];
['en', 'pt-BR', 'es'].forEach(lang => {
  const i18nInst = new I18nManager(lang);
  tmI18nKeys.forEach(key => {
    assert.notStrictEqual(i18nInst.t(key), key, `TestMass i18n key '${key}' must be translated in ${lang}`);
  });
});
console.log('✓ Test Mass Data Manager, parsing, filtering, deduplication, markup, and i18n verified.');

// 12. Integration & Test Tools (API Tester, SQL Safety Analyzer, Secret Store, DB Drivers & UI)
console.log('[Test 12] Testing Integration & Test Tools (API Tester, DB Safety, Secret Store, Helpers, UI & i18n)...');
const http = require('http');
const secretStoreService = require('../src/main/services/secretStoreService');
const apiTesterService = require('../src/main/services/apiTesterService');
const databaseService = require('../src/main/services/databaseService');
const IntegrationHelpers = require('../src/renderer/js/integrationHelpers');

// Secret store round-trip & config protection
const protectedCfg = secretStoreService.protectIntegrationConfig({
  dbProfiles: [
    { id: 'p1', name: 'Staging', savePassword: true, password: 'MySecretPassword!123' },
    { id: 'p2', name: 'SessionOnly', savePassword: false, password: 'TemporaryPassword' }
  ],
  apiSavedRequests: [
    { id: 'r1', method: 'GET', url: 'https://example.com', auth: { type: 'bearer', token: 'tok_abc_999' } }
  ]
});
assert.notStrictEqual(protectedCfg.dbProfiles[0].password, 'MySecretPassword!123', 'Saved DB password must be encoded/encrypted on disk');
assert.strictEqual(protectedCfg.dbProfiles[1].password, '', 'Unsaved DB password must be stripped when savePassword=false');
assert.notStrictEqual(protectedCfg.apiSavedRequests[0].auth.token, 'tok_abc_999', 'API Bearer token must be encoded/encrypted on disk');

const revealedCfg = secretStoreService.revealIntegrationConfig(protectedCfg);
assert.strictEqual(revealedCfg.dbProfiles[0].password, 'MySecretPassword!123', 'Saved DB password must decrypt back cleanly');
assert.strictEqual(revealedCfg.apiSavedRequests[0].auth.token, 'tok_abc_999', 'API Bearer token must decrypt back cleanly');

// SQL Safety Analyzer checks
assert.strictEqual(databaseService.analyzeSqlSafety('SELECT id, name FROM Customers WHERE status = \'DELETE\' -- UPDATE test').isDestructive, false);
assert.strictEqual(databaseService.analyzeSqlSafety('WITH cte AS (SELECT 1 AS a) SELECT * FROM cte').isDestructive, false);
const delSafety = databaseService.analyzeSqlSafety('DELETE FROM Customers WHERE id = 10');
assert.strictEqual(delSafety.isDestructive, true);
assert.ok(delSafety.matchedKeywords.includes('DELETE'));
const multiSafety = databaseService.analyzeSqlSafety('/* qa */ UPDATE Orders SET x = 1; DROP TABLE Temp;');
assert.strictEqual(multiSafety.isDestructive, true);
assert.ok(multiSafety.matchedKeywords.includes('UPDATE') && multiSafety.matchedKeywords.includes('DROP'));

// Verify pure-JS database driver packages resolve
assert.ok(require('mssql'), 'mssql driver must resolve');
assert.ok(require('mysql2/promise'), 'mysql2/promise driver must resolve');
assert.ok(require('pg').Client, 'pg Client driver must resolve');

// IntegrationHelpers cURL, CSV, and filtering
const curlCmd = IntegrationHelpers.buildCurlCommand({
  method: 'POST',
  url: 'https://api.test.local/orders',
  params: [{ key: 'env', value: 'qa', enabled: true }],
  headers: [{ key: 'X-Trace', value: '42', enabled: true }],
  auth: { type: 'bearer', token: 'secret_tok' },
  bodyType: 'json',
  body: '{"ok":true}',
  ignoreSsl: true
});
const parsedCurl = IntegrationHelpers.parseCurlCommand(curlCmd);
assert.strictEqual(parsedCurl.method, 'POST');
assert.strictEqual(parsedCurl.url, 'https://api.test.local/orders');
assert.strictEqual(parsedCurl.params[0].key, 'env');
assert.strictEqual(parsedCurl.params[0].value, 'qa');
assert.strictEqual(parsedCurl.auth.type, 'bearer');
assert.strictEqual(parsedCurl.auth.token, 'secret_tok');
assert.strictEqual(parsedCurl.bodyType, 'json');
assert.strictEqual(parsedCurl.ignoreSsl, true);

const csvOut = IntegrationHelpers.resultsToCsv(['id', 'nome'], [{ id: 1, nome: 'A, "B"' }], { includeBom: false });
assert.strictEqual(csvOut, 'id,nome\r\n1,"A, ""B"""');
const filteredOut = IntegrationHelpers.filterResultRows(['id', 'nome'], [{ id: 1, nome: 'Alice' }, { id: 2, nome: 'Bob' }], 'bob');
assert.strictEqual(filteredOut.length, 1);
assert.strictEqual(filteredOut[0].id, 2);

// Markup & i18n checks
assert.ok(indexHtmlContent.includes('id="navGroupIntegration"'), 'index.html must include navGroupIntegration');
assert.ok(indexHtmlContent.includes('id="tab-api-tester"'), 'index.html must include tab-api-tester');
assert.ok(indexHtmlContent.includes('id="tab-db-query"'), 'index.html must include tab-db-query');
const intI18nKeys = [
  'navIntegration', 'navSubApiTester', 'navSubDbQuery',
  'apiTitle', 'apiBtnSend', 'dbTitle', 'dbBtnTestConn', 'dbBtnExecute', 'dbSafeModeLabel'
];
['en', 'pt-BR', 'es'].forEach(lang => {
  const i18nInst = new I18nManager(lang);
  intI18nKeys.forEach(key => {
    assert.notStrictEqual(i18nInst.t(key), key, `Integration i18n key '${key}' must be translated in ${lang}`);
  });
});

(async () => {
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        method: req.method,
        url: req.url,
        authorization: req.headers.authorization || '',
        body: rawBody ? JSON.parse(rawBody) : null
      }));
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const getRes = await apiTesterService.executeRequest({
      method: 'GET',
      url: `http://127.0.0.1:${port}/items`,
      params: [{ key: 'page', value: '2', enabled: true }],
      auth: { type: 'bearer', token: 'qa-token' }
    });
    assert.strictEqual(getRes.success, true);
    assert.strictEqual(getRes.status, 200);
    assert.strictEqual(getRes.isJson, true);
    const getData = JSON.parse(getRes.body);
    assert.strictEqual(getData.url, '/items?page=2');
    assert.strictEqual(getData.authorization, 'Bearer qa-token');

    const postRes = await apiTesterService.executeRequest({
      method: 'POST',
      url: `http://127.0.0.1:${port}/items`,
      bodyType: 'json',
      body: JSON.stringify({ created: true })
    });
    assert.strictEqual(postRes.success, true);
    assert.strictEqual(postRes.status, 200);
    const postData = JSON.parse(postRes.body);
    assert.strictEqual(postData.method, 'POST');
    assert.deepStrictEqual(postData.body, { created: true });

    const blockedSqlRes = await databaseService.executeQuery({
      profile: { engine: 'postgres', host: '127.0.0.1', port: 5432, user: 'u' },
      query: 'DELETE FROM qa_users',
      safeMode: true,
      confirmedDestructive: false
    });
    assert.strictEqual(blockedSqlRes.requiresConfirmation, true);
    assert.ok(blockedSqlRes.matchedKeywords.includes('DELETE'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('✓ Integration & Test Tools (API Tester, DB Safety, Secret Store, Helpers, UI & i18n) verified.');

  // 13. Security Audit Hardening (QCT-01..QCT-11) & Corporate SI Edition
  console.log('[Test 13] Verifying Security Audit Hardening (QCT-01..QCT-11) & Corporate SI Edition...');
  const securityPolicyService = require('../src/main/services/securityPolicyService');
  const zipExportService = require('../src/main/services/zipExportService');

  const stdPolicy = securityPolicyService.getSecurityPolicy('standard');
  const corpPolicy = securityPolicyService.getSecurityPolicy('corporate');
  assert.strictEqual(stdPolicy.isCorporate, false);
  assert.strictEqual(stdPolicy.allowGoogleDrive, true);
  assert.strictEqual(stdPolicy.allowPublicDriveLinks, false);
  assert.strictEqual(stdPolicy.allowAutoUpdater, true);
  assert.strictEqual(stdPolicy.allowCloudSpeechRecognition, true);

  assert.strictEqual(corpPolicy.isCorporate, true);
  assert.strictEqual(corpPolicy.allowGoogleDrive, false, 'Corporate policy must disable Google Drive (QCT-01/02)');
  assert.strictEqual(corpPolicy.allowAutoUpdater, false, 'Corporate policy must disable public auto-updater (QCT-04)');
  assert.strictEqual(corpPolicy.allowPortableTarget, false, 'Corporate policy must disallow portable builds (QCT-04)');
  assert.strictEqual(corpPolicy.allowCloudSpeechRecognition, false, 'Corporate policy must disable cloud speech recognition (QCT-03)');
  assert.strictEqual(corpPolicy.defaultAudioCaptureEnabled, false, 'Corporate policy must default audio capture to OFF (QCT-03)');
  assert.strictEqual(corpPolicy.warnOnRemoteDesktopCapture, true, 'Corporate policy must enable RDS/Prod warning (QCT-08)');

  // QCT-05: Telemetry must omit hostname and username by default
  const defaultTelemetry = systemInfoService.getSystemTelemetry();
  assert.strictEqual(defaultTelemetry.os.hostname, undefined, 'Default telemetry must omit hostname (QCT-05)');
  assert.strictEqual(defaultTelemetry.os.username, undefined, 'Default telemetry must omit username (QCT-05)');
  assert.strictEqual(DEFAULT_CONFIG.qa.includeMachineIdentity, false, 'includeMachineIdentity must default to false');

  // QCT-02: Google Drive secrets protected on disk
  const gdriveProtected = secretStoreService.protectGoogleDriveConfig({
    connected: true,
    email: 'qa@example.com',
    accessToken: 'ya29.secret_access',
    refreshToken: '1//secret_refresh',
    clientSecret: 'GOCSPX-secret'
  });
  assert.notStrictEqual(gdriveProtected.accessToken, 'ya29.secret_access');
  assert.notStrictEqual(gdriveProtected.refreshToken, '1//secret_refresh');
  assert.notStrictEqual(gdriveProtected.clientSecret, 'GOCSPX-secret');
  const gdriveRevealed = secretStoreService.revealGoogleDriveConfig(gdriveProtected);
  assert.strictEqual(gdriveRevealed.accessToken, 'ya29.secret_access');
  assert.strictEqual(gdriveRevealed.refreshToken, '1//secret_refresh');
  assert.strictEqual(gdriveRevealed.clientSecret, 'GOCSPX-secret');

  // QCT-09 & QCT-10: Path traversal restriction + zero child_process.exec in storageService + ZIP export
  const outsideRes = storageService.resolveSafeOutputPath(path.join(__dirname, '../package.json'), { mustExist: true });
  assert.strictEqual(outsideRes.valid, false, 'Paths outside outputDirectory must be rejected (QCT-09)');
  const storageSrc = fs.readFileSync(path.join(__dirname, '../src/main/services/storageService.js'), 'utf8');
  assert.ok(!storageSrc.includes("require('child_process')"), 'storageService must not spawn shell commands via exec (QCT-10)');

  const zipBuf = zipExportService.buildZipBuffer([{ name: 'report.txt', data: Buffer.from('QA Evidence') }]);
  assert.strictEqual(zipBuf.readUInt32LE(0), 0x04034B50, 'zipExportService must emit valid PKZIP local file header');

  // QCT-07: No fabricated form narration in CaptionGenerator
  const CaptionGenerator = require('../src/renderer/js/captionGenerator');
  const capGen = new CaptionGenerator();
  await capGen.transcribeVideoAudio({ durationSec: 2 }, 'pt-BR', {
    title: 'Sensitive Form Title',
    steps: ['Passo confidencial'],
    actual: 'Erro privado'
  });
  assert.strictEqual(capGen.getText(), '', 'CaptionGenerator must not fabricate captions from defect form fields (QCT-07)');

  // QCT-11: CSP across all HTML files and zero Google Fonts external stylesheet
  assert.ok(!indexHtmlContent.includes('fonts.googleapis.com'), 'index.html must not load external Google Fonts (QCT-11)');
  [
    '../src/renderer/index.html',
    '../src/renderer/overlays/cursor.html',
    '../src/renderer/overlays/drawing.html',
    '../src/renderer/overlays/miniController.html',
    '../src/renderer/overlays/selection.html'
  ].forEach((relHtml) => {
    const htmlStr = fs.readFileSync(path.join(__dirname, relHtml), 'utf8');
    assert.ok(htmlStr.includes('http-equiv="Content-Security-Policy"'), `${relHtml} must define Content-Security-Policy (QCT-11)`);
  });

  // QCT-04: Corporate builder config excludes portable and separates dist output folder
  const pkgJsonCfg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  assert.strictEqual(pkgJsonCfg.build.directories.output, 'dist/standard', 'Main build must output to dist/standard');
  const corpBuilderCfg = JSON.parse(fs.readFileSync(path.join(__dirname, '../electron-builder.corporate.json'), 'utf8'));
  assert.strictEqual(corpBuilderCfg.directories.output, 'dist/corporate', 'Corporate build must output to dist/corporate');
  assert.deepStrictEqual(corpBuilderCfg.win.target.map((t) => t.target), ['nsis'], 'Corporate build must package only NSIS installer (QCT-04)');

  const siI18nKeys = [
    'editionCorpBadge', 'chkGdrivePublicLink', 'btnExportZip', 'ttExportZip',
    'rdsWarnTitle', 'rdsWarnDesc', 'corpSysAudioWarnConfirm', 'corpMicAudioWarnConfirm'
  ];
  ['en', 'pt-BR', 'es'].forEach((lang) => {
    const i18nInst = new I18nManager(lang);
    siI18nKeys.forEach((key) => {
      assert.notStrictEqual(i18nInst.t(key), key, `SI i18n key '${key}' must be translated in ${lang}`);
    });
  });

  console.log('✓ Security Audit Hardening (QCT-01..QCT-11) & Corporate SI Edition verified.');
  console.log('--- ALL QACAPTURETOOL TESTS PASSED! ---');
})().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
