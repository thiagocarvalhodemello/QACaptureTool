const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('--- VERIFYING RECTANGLE CAPTURE & LOCALIZATION FIXES ---');

// 1. Verify i18n Translations
console.log('\n[Check 1] Verifying Translation Dictionaries...');
const { translations, I18nManager } = require('../src/renderer/js/i18n');

// Check Portuguese (Brazil)
assert.strictEqual(translations['pt-BR'].recLabel, 'GRAVAR', 'pt-BR recLabel must be GRAVAR');
assert.strictEqual(translations['pt-BR'].stopLabel, 'PARAR', 'pt-BR stopLabel must be PARAR');
assert.strictEqual(translations['pt-BR'].snapLabel, 'CAPTURAR', 'pt-BR snapLabel must be CAPTURAR');
assert.strictEqual(translations['pt-BR'].qaTargetLabel, 'ÁREA ALVO', 'pt-BR qaTargetLabel must be ÁREA ALVO');
assert.strictEqual(translations['pt-BR'].presetSize, 'Predefinição', 'pt-BR presetSize must be Predefinição');
assert.ok(translations['pt-BR'].langOptionEn.startsWith('Inglês'), 'pt-BR langOptionEn must start with Inglês (found: ' + translations['pt-BR'].langOptionEn + ')');
assert.strictEqual(translations['pt-BR'].langOptionPt, 'Português (Brasil)');
assert.strictEqual(translations['pt-BR'].langOptionEs, 'Espanhol');

// Check Spanish
assert.strictEqual(translations['es'].recLabel, 'GRABAR', 'es recLabel must be GRABAR');
assert.strictEqual(translations['es'].stopLabel, 'PARAR', 'es stopLabel must be PARAR');
assert.strictEqual(translations['es'].snapLabel, 'CAPTURAR', 'es snapLabel must be CAPTURAR');
assert.strictEqual(translations['es'].qaTargetLabel, 'ÁREA OBJETIVO', 'es qaTargetLabel must be ÁREA OBJETIVO');
assert.strictEqual(translations['es'].presetSize, 'Preajuste', 'es presetSize must be Preajuste');
assert.ok(translations['es'].langOptionEn.startsWith('Inglés'), 'es langOptionEn must start with Inglés (found: ' + translations['es'].langOptionEn + ')');
assert.strictEqual(translations['es'].langOptionPt, 'Portugués (Brasil)');
assert.strictEqual(translations['es'].langOptionEs, 'Español');

// Check English
assert.strictEqual(translations['en'].recLabel, 'RECORD', 'en recLabel must be RECORD');
assert.strictEqual(translations['en'].stopLabel, 'STOP', 'en stopLabel must be STOP');
assert.strictEqual(translations['en'].snapLabel, 'SNAP', 'en snapLabel must be SNAP');
assert.strictEqual(translations['en'].qaTargetLabel, 'QA TARGET', 'en qaTargetLabel must be QA TARGET');
assert.strictEqual(translations['en'].presetSize, 'Preset Size', 'en presetSize must be Preset Size');
assert.strictEqual(translations['en'].langOptionEn, 'English (International English)');

console.log('✓ All language dictionaries (pt-BR, es, en) verified successfully:');
console.log('  - pt-BR: Record =', translations['pt-BR'].recLabel, '| English Option =', translations['pt-BR'].langOptionEn);
console.log('  - es: Record =', translations['es'].recLabel, '| English Option =', translations['es'].langOptionEn);
console.log('  - en: Record =', translations['en'].recLabel, '| English Option =', translations['en'].langOptionEn);

// 2. Verify I18nManager Behavior
console.log('\n[Check 2] Testing I18nManager switching & t() fallback...');
const mgr = new I18nManager('en');
assert.strictEqual(mgr.t('recLabel'), 'RECORD');
assert.strictEqual(mgr.t('langOptionEn'), 'English (International English)');

mgr.setLanguage('pt-BR');
assert.strictEqual(mgr.t('recLabel'), 'GRAVAR');
assert.strictEqual(mgr.t('langOptionEn'), 'Inglês (Inglês Internacional)');

mgr.setLanguage('es');
assert.strictEqual(mgr.t('recLabel'), 'GRABAR');
assert.strictEqual(mgr.t('langOptionEn'), 'Inglés (Inglés Internacional)');
console.log('✓ I18nManager language switching verified.');

// 3. Verify Window Content Protection (WDA_EXCLUDEFROMCAPTURE disabled for showcase/recordability)
console.log('\n[Check 3] Verifying Screen Capture Inclusion (setContentProtection false) in main windows...');
const selWinSrc = fs.readFileSync(path.join(__dirname, '../src/main/windows/selectionOverlay.js'), 'utf8');
assert.ok(selWinSrc.includes('selectionWindow.setContentProtection(false)'), 'selectionOverlay must call setContentProtection(false)');

const mainWinSrc = fs.readFileSync(path.join(__dirname, '../src/main/windows/mainWindow.js'), 'utf8');
assert.ok(mainWinSrc.includes('mainWindowInstance.setContentProtection(false)'), 'mainWindow must call setContentProtection(false)');

const miniWinSrc = fs.readFileSync(path.join(__dirname, '../src/main/windows/miniControllerWindow.js'), 'utf8');
assert.ok(miniWinSrc.includes('miniControllerWin.setContentProtection(false)'), 'miniControllerWindow must call setContentProtection(false)');
console.log('✓ setContentProtection(false) is implemented across selectionWindow, mainWindowInstance, and miniControllerWin.');

// 4. Verify Rectangle Screenshot Cropping Logic in recorder.js
console.log('\n[Check 4] Verifying Rectangle Screenshot Cropping in recorder.js...');
const recSrc = fs.readFileSync(path.join(__dirname, '../src/renderer/js/recorder.js'), 'utf8');
assert.ok(recSrc.includes("if (this.captureMode === 'rectangle' && this.targetBounds)"), 'captureScreenshot must check rectangle mode and targetBounds');
assert.ok(recSrc.includes('ctx.drawImage(sourceElement, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height)'), 'captureScreenshot must crop to rectangle target bounds');
console.log('✓ Rectangle screenshot cropping verified in recorder.js.');

// 5. Verify HTML files have proper data-i18n attributes
console.log('\n[Check 5] Verifying data-i18n attributes in index.html, selection.html, miniController.html...');
const indexHtml = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
assert.ok(indexHtml.includes('data-i18n="langOptionEn"'), 'index.html must have data-i18n="langOptionEn"');
assert.ok(indexHtml.includes('data-i18n="langOptionPt"'), 'index.html must have data-i18n="langOptionPt"');
assert.ok(indexHtml.includes('data-i18n="langOptionEs"'), 'index.html must have data-i18n="langOptionEs"');

const selHtml = fs.readFileSync(path.join(__dirname, '../src/renderer/overlays/selection.html'), 'utf8');
assert.ok(selHtml.includes('src="../js/i18n.js"'), 'selection.html must load i18n.js');
assert.ok(selHtml.includes('data-i18n="qaTargetLabel"'), 'selection.html must have data-i18n="qaTargetLabel"');
assert.ok(selHtml.includes('data-i18n="recLabel"'), 'selection.html must have data-i18n="recLabel"');
assert.ok(selHtml.includes('data-i18n="snapLabel"'), 'selection.html must have data-i18n="snapLabel"');

const miniHtml = fs.readFileSync(path.join(__dirname, '../src/renderer/overlays/miniController.html'), 'utf8');
assert.ok(miniHtml.includes('src="../js/i18n.js"'), 'miniController.html must load i18n.js');
assert.ok(miniHtml.includes('data-i18n="stopLabel"'), 'miniController.html must have data-i18n="stopLabel"');

console.log('✓ HTML markup and scripts verified.');

console.log('\n--- ALL RECTANGLE CAPTURE & LOCALIZATION CHECKS PASSED! ---');
