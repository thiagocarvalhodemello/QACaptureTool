const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('--- RUNNING QACAPTURE CORE SYSTEM TESTS ---');

// 1. Test Config & Storage
console.log('[Test 1] Testing Default Configuration...');
const { DEFAULT_CONFIG } = require('../src/main/config');
assert.strictEqual(DEFAULT_CONFIG.version, '1.0.0');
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
console.log(`✓ Telemetry collected successfully: ${telemetry.os.name} | ${telemetry.hardware.cpuModel} | ${telemetry.hardware.totalRamGB}`);

// 3. Test Defect Report Generation
console.log('[Test 3] Testing Defect Report Markdown & JSON Generator...');
const defectReportService = require('../src/main/services/defectReportService');
const testMediaFile = path.join(__dirname, '../temp_test_capture.webm');
fs.writeFileSync(testMediaFile, Buffer.from('mock video data'));

const reportResult = defectReportService.generateReport(testMediaFile, {
  ticketId: 'BUG-TEST-001',
  title: 'Automated test suite verification',
  severity: 'Critical',
  steps: ['Step 1: Open test app', 'Step 2: Trigger mock error'],
  expected: 'Pass without failure',
  actual: 'Mock failure reproduced'
});

assert.strictEqual(reportResult.success, true);
assert.ok(fs.existsSync(reportResult.mdFilePath), 'Markdown report must exist');
assert.ok(fs.existsSync(reportResult.jsonFilePath), 'JSON report must exist');

const mdContent = fs.readFileSync(reportResult.mdFilePath, 'utf8');
assert.ok(mdContent.includes('[BUG-TEST-001]'), 'MD report must include Ticket ID');
assert.ok(mdContent.includes('Critical'), 'MD report must include severity');

console.log('✓ Markdown & JSON defect reports generated successfully:');
console.log(`   - MD: ${reportResult.mdFilePath}`);
console.log(`   - JSON: ${reportResult.jsonFilePath}`);

// Cleanup test files
try {
  fs.unlinkSync(testMediaFile);
  fs.unlinkSync(reportResult.mdFilePath);
  fs.unlinkSync(reportResult.jsonFilePath);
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

console.log('--- ALL QACAPTURE TESTS PASSED! ---');
