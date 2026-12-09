// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

const electron = require('electron');

const safeStorage = (electron && typeof electron === 'object' && electron.safeStorage)
  ? electron.safeStorage
  : null;

const DPAPI_PREFIX = 'dpapi:';
const FALLBACK_PREFIX = 'b64:';

function isDpapiAvailable() {
  try {
    return Boolean(safeStorage && typeof safeStorage.isEncryptionAvailable === 'function' && safeStorage.isEncryptionAvailable());
  } catch (_) {
    return false;
  }
}

function encryptSecret(plain) {
  if (plain === undefined || plain === null || plain === '') return '';
  const text = String(plain);
  if (text.startsWith(DPAPI_PREFIX)) return text;

  if (isDpapiAvailable()) {
    try {
      const encryptedBuf = safeStorage.encryptString(text);
      return `${DPAPI_PREFIX}${encryptedBuf.toString('base64')}`;
    } catch (err) {
      console.warn('[SecretStore] safeStorage.encryptString failed, using encoded fallback:', err.message);
    }
  }

  return `${FALLBACK_PREFIX}${Buffer.from(text, 'utf8').toString('base64')}`;
}

function decryptSecret(stored) {
  if (stored === undefined || stored === null || stored === '') return '';
  const text = String(stored);

  if (text.startsWith(DPAPI_PREFIX)) {
    if (!isDpapiAvailable()) {
      return '';
    }
    try {
      const buf = Buffer.from(text.slice(DPAPI_PREFIX.length), 'base64');
      return safeStorage.decryptString(buf);
    } catch (err) {
      console.warn('[SecretStore] safeStorage.decryptString failed:', err.message);
      return '';
    }
  }

  if (text.startsWith(FALLBACK_PREFIX)) {
    try {
      return Buffer.from(text.slice(FALLBACK_PREFIX.length), 'base64').toString('utf8');
    } catch (_) {
      return '';
    }
  }

  // Legacy plain text
  return text;
}

function cloneJsonSafe(value) {
  if (!value || typeof value !== 'object') return {};
  return JSON.parse(JSON.stringify(value));
}

function transformAuthObject(auth, fn) {
  if (!auth || typeof auth !== 'object') return auth;
  const copy = { ...auth };
  if (copy.token) copy.token = fn(copy.token);
  if (copy.password) copy.password = fn(copy.password);
  if (copy.apiKeyValue) copy.apiKeyValue = fn(copy.apiKeyValue);
  return copy;
}

function protectIntegrationConfig(integrationTools) {
  const clone = cloneJsonSafe(integrationTools);

  if (Array.isArray(clone.dbProfiles)) {
    clone.dbProfiles = clone.dbProfiles.map((profile) => {
      if (!profile || typeof profile !== 'object') return profile;
      const next = { ...profile };
      if (next.savePassword === true && next.password) {
        next.password = encryptSecret(next.password);
      } else {
        next.password = '';
      }
      return next;
    });
  }

  if (Array.isArray(clone.apiSavedRequests)) {
    clone.apiSavedRequests = clone.apiSavedRequests.map((req) => (
      req && typeof req === 'object'
        ? { ...req, auth: transformAuthObject(req.auth, encryptSecret) }
        : req
    ));
  }

  if (Array.isArray(clone.apiHistory)) {
    clone.apiHistory = clone.apiHistory.map((item) => (
      item && typeof item === 'object'
        ? { ...item, auth: transformAuthObject(item.auth, encryptSecret) }
        : item
    ));
  }

  return clone;
}

function revealIntegrationConfig(integrationTools) {
  const clone = cloneJsonSafe(integrationTools);

  if (Array.isArray(clone.dbProfiles)) {
    clone.dbProfiles = clone.dbProfiles.map((profile) => {
      if (!profile || typeof profile !== 'object') return profile;
      const next = { ...profile };
      next.password = next.password ? decryptSecret(next.password) : '';
      return next;
    });
  }

  if (Array.isArray(clone.apiSavedRequests)) {
    clone.apiSavedRequests = clone.apiSavedRequests.map((req) => (
      req && typeof req === 'object'
        ? { ...req, auth: transformAuthObject(req.auth, decryptSecret) }
        : req
    ));
  }

  if (Array.isArray(clone.apiHistory)) {
    clone.apiHistory = clone.apiHistory.map((item) => (
      item && typeof item === 'object'
        ? { ...item, auth: transformAuthObject(item.auth, decryptSecret) }
        : item
    ));
  }

  return clone;
}

function protectGoogleDriveConfig(googleDrive) {
  if (!googleDrive || typeof googleDrive !== 'object') return googleDrive;
  const copy = { ...googleDrive };
  if (copy.accessToken) copy.accessToken = encryptSecret(copy.accessToken);
  if (copy.refreshToken) copy.refreshToken = encryptSecret(copy.refreshToken);
  if (copy.clientSecret) copy.clientSecret = encryptSecret(copy.clientSecret);
  return copy;
}

function revealGoogleDriveConfig(googleDrive) {
  if (!googleDrive || typeof googleDrive !== 'object') return googleDrive;
  const copy = { ...googleDrive };
  if (copy.accessToken) copy.accessToken = decryptSecret(copy.accessToken);
  if (copy.refreshToken) copy.refreshToken = decryptSecret(copy.refreshToken);
  if (copy.clientSecret) copy.clientSecret = decryptSecret(copy.clientSecret);
  return copy;
}

module.exports = {
  isDpapiAvailable,
  encryptSecret,
  decryptSecret,
  protectIntegrationConfig,
  revealIntegrationConfig,
  protectGoogleDriveConfig,
  revealGoogleDriveConfig
};
