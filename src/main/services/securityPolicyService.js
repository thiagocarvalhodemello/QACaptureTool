// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

const fs = require('fs');
const path = require('path');
const electron = require('electron');

const app = (electron && typeof electron === 'object' && electron.app) ? electron.app : null;
const EDITION_FILE = path.join(__dirname, '../edition.json');

function readEmbeddedEdition() {
  try {
    if (fs.existsSync(EDITION_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(EDITION_FILE, 'utf8'));
      if (parsed && parsed.edition === 'corporate') {
        return 'corporate';
      }
    }
  } catch (_) {}
  return 'standard';
}

function getEdition() {
  const embedded = readEmbeddedEdition();
  if (embedded === 'corporate') {
    return 'corporate';
  }
  // Allow dev/CLI switching when running unpackaged from source
  const isPackaged = Boolean(app && app.isPackaged);
  if (!isPackaged) {
    if (
      process.argv.includes('--corporate')
      || String(process.env.QACAPTURE_EDITION || '').trim().toLowerCase() === 'corporate'
    ) {
      return 'corporate';
    }
  }
  return 'standard';
}

function isCorporateEdition() {
  return getEdition() === 'corporate';
}

function getSecurityPolicy(editionOverride = null) {
  const edition = editionOverride === 'corporate'
    ? 'corporate'
    : (editionOverride === 'standard' ? 'standard' : getEdition());
  const isCorporate = edition === 'corporate';

  return {
    edition,
    isCorporate,
    allowGoogleDrive: !isCorporate,
    allowPublicDriveLinks: false,
    allowAutoUpdater: !isCorporate,
    allowPortableTarget: !isCorporate,
    allowCloudSpeechRecognition: !isCorporate,
    allowMachineIdentityInReports: false,
    defaultAudioCaptureEnabled: !isCorporate,
    requireAudioEnableConfirmation: isCorporate,
    warnOnRemoteDesktopCapture: isCorporate
  };
}

module.exports = {
  getEdition,
  isCorporateEdition,
  getSecurityPolicy,
  readEmbeddedEdition
};
