const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== STARTING GOOGLE DRIVE & SHARE FEATURE TESTS ===');

// 1. Test googleDriveService functionality
console.log('\n[Test 1] Testing googleDriveService methods...');
const googleDriveService = require('../src/main/services/googleDriveService');
const storageService = require('../src/main/services/storageService');

// Initial disconnect to test clean state
googleDriveService.disconnect();
let status = googleDriveService.getStatus();
assert.strictEqual(status.connected, false, 'Initial state should be disconnected');

(async () => {
  try {
    // Connect with demo token
    const connectRes = await googleDriveService.connectWithToken({
      accessToken: 'demo_token_qa_studio',
      email: 'qa.lead@example.com'
    });
    assert.strictEqual(connectRes.success, true, 'Connect with demo token must succeed');
    assert.strictEqual(connectRes.email, 'qa.lead@example.com', 'Connected email must match');

    status = googleDriveService.getStatus();
    assert.strictEqual(status.connected, true, 'Status must be connected');
    assert.strictEqual(status.email, 'qa.lead@example.com', 'Email must persist in status');

    // Test uploadAndShare with a temporary test file
    const testVideoPath = path.join(__dirname, '../temp_gdrive_test.mp4');
    fs.writeFileSync(testVideoPath, Buffer.from('mock mp4 video content for google drive upload'));

    const uploadRes = await googleDriveService.uploadAndShare(testVideoPath);
    assert.strictEqual(uploadRes.success, true, 'uploadAndShare must succeed');
    assert.ok(uploadRes.shareUrl, 'shareUrl must be present');
    assert.ok(uploadRes.shareUrl.includes('drive.google.com/file/d/'), 'shareUrl must be a Google Drive link');
    assert.ok(uploadRes.shareUrl.includes('usp=sharing'), 'shareUrl must have usp=sharing parameter');
    assert.strictEqual(uploadRes.fileName, 'temp_gdrive_test.mp4', 'fileName must match');
    console.log('✓ PASS: File uploaded and shareable link generated:', uploadRes.shareUrl);

    // Clean up temporary file
    try { fs.unlinkSync(testVideoPath); } catch (_) {}

    // Test disconnect
    googleDriveService.disconnect();
    status = googleDriveService.getStatus();
    assert.strictEqual(status.connected, false, 'Status after disconnect must be false');
    console.log('✓ PASS: Google Drive disconnect verified.');

    // 2. Test Library buttons order in app.js: [Open] [Show] [Share] [Delete]
    console.log('\n[Test 2] Verifying Library buttons order: [Open] [Show] [Share] [Delete]...');
    const appJs = fs.readFileSync(path.join(__dirname, '../src/renderer/js/app.js'), 'utf8');

    const openIdx = appJs.indexOf('btn-open-file');
    const showIdx = appJs.indexOf('btn-reveal-file');
    const shareIdx = appJs.indexOf('btn-share-file');
    const deleteIdx = appJs.indexOf('btn-delete-file');

    assert.ok(openIdx > 0, 'btn-open-file must exist');
    assert.ok(showIdx > openIdx, 'btn-reveal-file must follow btn-open-file');
    assert.ok(shareIdx > showIdx, 'btn-share-file must follow btn-reveal-file');
    assert.ok(deleteIdx > shareIdx, 'btn-delete-file must follow btn-share-file');
    console.log(`✓ PASS: Button order verified: [Open] (pos ${openIdx}) -> [Show] (pos ${showIdx}) -> [Share] (pos ${shareIdx}) -> [Delete] (pos ${deleteIdx})`);

    // 3. Test i18n Translations across en, pt-BR, es
    console.log('\n[Test 3] Verifying i18n translations for all 3 languages...');
    const { translations } = require('../src/renderer/js/i18n');

    ['en', 'pt-BR', 'es'].forEach(lang => {
      const dict = translations[lang];
      assert.ok(dict.btnOpen, `${lang} must have btnOpen`);
      assert.ok(dict.btnShow, `${lang} must have btnShow`);
      assert.ok(dict.btnShare, `${lang} must have btnShare`);
      assert.ok(dict.btnDelete, `${lang} must have btnDelete`);
      assert.ok(dict.btnCopyUrl, `${lang} must have btnCopyUrl`);
      assert.ok(dict.modalShareTitle, `${lang} must have modalShareTitle`);
      assert.ok(dict.gdriveTitle, `${lang} must have gdriveTitle`);
    });

    console.log('  - en: [', translations.en.btnOpen, '], [', translations.en.btnShow, '], [', translations.en.btnShare, '], [', translations.en.btnDelete, ']');
    console.log('  - pt-BR: [', translations['pt-BR'].btnOpen, '], [', translations['pt-BR'].btnShow, '], [', translations['pt-BR'].btnShare, '], [', translations['pt-BR'].btnDelete, ']');
    console.log('  - es: [', translations.es.btnOpen, '], [', translations.es.btnShow, '], [', translations.es.btnShare, '], [', translations.es.btnDelete, ']');
    console.log('✓ PASS: Translations verified in English, Portuguese, and Spanish.');

    // 4. Test HTML Markup for modals & settings card
    console.log('\n[Test 4] Verifying HTML markup for Share Modal, Connect Modal, and Settings...');
    const indexHtml = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');

    assert.ok(indexHtml.includes('id="modalShareDrive"'), 'modalShareDrive must exist');
    assert.ok(indexHtml.includes('id="shareUrlInput"'), 'shareUrlInput must exist');
    assert.ok(indexHtml.includes('id="btnCopyShareUrl"'), 'btnCopyShareUrl must exist');
    assert.ok(indexHtml.includes('id="modalConnectDrive"'), 'modalConnectDrive must exist');
    assert.ok(indexHtml.includes('id="gdriveStatusBadge"'), 'gdriveStatusBadge must exist');
    console.log('✓ PASS: Modal markup and settings cards verified in index.html.');

    // 5. Test Preload API exposure
    console.log('\n[Test 5] Verifying qaAPI methods in preload/index.js...');
    const preloadJs = fs.readFileSync(path.join(__dirname, '../src/preload/index.js'), 'utf8');
    assert.ok(preloadJs.includes('gdriveGetStatus:'), 'gdriveGetStatus must be exposed in qaAPI');
    assert.ok(preloadJs.includes('gdriveConnectWithToken:'), 'gdriveConnectWithToken must be exposed in qaAPI');
    assert.ok(preloadJs.includes('gdriveUploadAndShare:'), 'gdriveUploadAndShare must be exposed in qaAPI');
    assert.ok(preloadJs.includes('gdriveDisconnect:'), 'gdriveDisconnect must be exposed in qaAPI');
    console.log('✓ PASS: All Google Drive methods exposed in preload qaAPI.');

    console.log('\n=== ALL GOOGLE DRIVE & SHARE FEATURE TESTS PASSED (5/5) ===');
    process.exit(0);
  } catch (err) {
    console.error('Test failure:', err);
    process.exit(1);
  }
})();
