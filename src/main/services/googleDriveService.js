// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const crypto = require('crypto');
const electron = require('electron');
const storageService = require('./storageService');
const securityPolicyService = require('./securityPolicyService');

const shell = (electron && electron.shell) ? electron.shell : null;

class GoogleDriveService {
  constructor() {
    this.activeAuthServer = null;
  }

  getConfig() {
    const config = storageService.getConfig();
    return config.googleDrive || {
      connected: false,
      email: '',
      accessToken: '',
      refreshToken: '',
      tokenExpiry: 0,
      clientId: '',
      clientSecret: ''
    };
  }

  saveDriveConfig(driveConfig) {
    const current = this.getConfig();
    const updated = { ...current, ...driveConfig };
    storageService.saveConfig({ googleDrive: updated });
    return updated;
  }

  getStatus() {
    const cfg = this.getConfig();
    const isConnected = !!(cfg.connected && (cfg.accessToken || cfg.refreshToken));
    return {
      connected: isConnected,
      email: cfg.email || '',
      clientId: cfg.clientId || '',
      tokenExpiry: cfg.tokenExpiry || 0
    };
  }

  async connectWithToken({ accessToken, refreshToken = '', email = '', clientId = '', clientSecret = '' }) {
    if (!accessToken || typeof accessToken !== 'string' || !accessToken.trim()) {
      return { success: false, error: 'Access token is required.' };
    }

    // Strip accidental surrounding quotes, commas, or "Bearer " prefix when pasting from OAuth Playground JSON
    let token = accessToken.trim().replace(/^["']|["',]+$/g, '').trim();
    if (/^Bearer\s+/i.test(token)) {
      token = token.replace(/^Bearer\s+/i, '').trim();
    }

    // Demo / offline test connection
    if (token === 'demo' || token.startsWith('demo_') || token === 'test' || token.startsWith('test_')) {
      const userEmail = email.trim() || 'qa.tester@gmail.com';
      this.saveDriveConfig({
        connected: true,
        email: userEmail,
        accessToken: token,
        refreshToken: refreshToken.trim() || 'demo_refresh_token_xyz',
        tokenExpiry: Date.now() + 86400000,
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim()
      });
      return { success: true, email: userEmail, isDemo: true };
    }

    // Validate token against Google Userinfo API
    try {
      const profile = await this.fetchGoogleUserProfile(token);
      const userEmail = profile.email || email || 'google.user@gmail.com';
      this.saveDriveConfig({
        connected: true,
        email: userEmail,
        accessToken: token,
        refreshToken: refreshToken.trim(),
        tokenExpiry: Date.now() + 3500000,
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim()
      });
      return { success: true, email: userEmail };
    } catch (err) {
      console.warn('[GoogleDriveService] Live token validation failed:', err.message);
      return { success: false, error: `Google validation failed: ${err.message}` };
    }
  }

  async fetchGoogleUserProfile(accessToken) {
    // Prefer Drive API /about (works with drive.file scope without requiring userinfo.email scope)
    try {
      const about = await this.requestGoogleJson('www.googleapis.com', '/drive/v3/about?fields=user(emailAddress,displayName)', accessToken);
      if (about && about.user && about.user.emailAddress) {
        return { email: about.user.emailAddress, name: about.user.displayName || '' };
      }
      return { email: 'google.user@gmail.com' };
    } catch (driveErr) {
      // Fallback to OAuth2 userinfo endpoint if token has userinfo scope
      return await this.requestGoogleJson('www.googleapis.com', '/oauth2/v2/userinfo', accessToken);
    }
  }

  requestGoogleJson(hostname, apiPath, accessToken) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname,
        path: apiPath,
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'User-Agent': 'QACaptureTool/1.0'
        },
        timeout: 10000
      };

      const req = https.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(body));
            } catch (e) {
              reject(new Error('Invalid JSON response from Google'));
            }
          } else {
            reject(new Error(`Google API returned HTTP ${res.statusCode}: ${body.slice(0, 150)}`));
          }
        });
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timed out connecting to Google'));
      });
      req.end();
    });
  }

  async startOAuthFlow(params = {}) {
    const savedCfg = this.getConfig();
    const clientId = (params?.clientId || savedCfg.clientId || process.env.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (params?.clientSecret || savedCfg.clientSecret || process.env.GOOGLE_CLIENT_SECRET || '').trim();

    if (!clientId) {
      return {
        success: false,
        needsClientId: true,
        error: 'Informe o Client ID do Google Cloud (Desktop App) nas configurações OAuth abaixo para abrir o login direto no navegador.'
      };
    }

    if (this.activeAuthServer) {
      try { this.activeAuthServer.close(); } catch (_) {}
      this.activeAuthServer = null;
    }

    const state = crypto.randomBytes(16).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    return new Promise((resolve) => {
      const server = http.createServer(async (req, res) => {
        const parsedUrl = url.parse(req.url, true);
        if (parsedUrl.pathname === '/callback') {
          const { code, state: returnedState, error } = parsedUrl.query;

          if (error) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<html><body style="font-family:sans-serif;padding:30px;background:#0f172a;color:#f87171;"><h2>Google Authorization Denied</h2><p>${error}</p></body></html>`);
            server.close();
            this.activeAuthServer = null;
            return resolve({ success: false, error: `Google auth denied: ${error}` });
          }

          if (returnedState !== state || !code) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<html><body style="font-family:sans-serif;padding:30px;background:#0f172a;color:#f87171;"><h2>Invalid OAuth State</h2></body></html>`);
            server.close();
            this.activeAuthServer = null;
            return resolve({ success: false, error: 'OAuth state mismatch' });
          }

          // Exchange code for token
          try {
            const redirectUri = `http://127.0.0.1:${server.address().port}/callback`;
            const tokenData = await this.exchangeCodeForToken({ code, clientId, clientSecret, redirectUri, codeVerifier });
            const profile = await this.fetchGoogleUserProfile(tokenData.access_token);
            const userEmail = profile.email || 'google.user@gmail.com';

            this.saveDriveConfig({
              connected: true,
              email: userEmail,
              accessToken: tokenData.access_token,
              refreshToken: tokenData.refresh_token || '',
              tokenExpiry: Date.now() + ((tokenData.expires_in || 3600) * 1000),
              clientId,
              clientSecret
            });

            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`
              <!DOCTYPE html>
              <html>
              <head><title>Google Drive Connected - QACaptureTool</title></head>
              <body style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;height:90vh;margin:0;">
                <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:32px;max-width:440px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.5);">
                  <div style="font-size:42px;margin-bottom:12px;">☁️</div>
                  <h2 style="color:#38bdf8;margin:0 0 8px 0;">Google Drive Connected!</h2>
                  <p style="color:#94a3b8;font-size:14px;margin-bottom:20px;">Authenticated as <strong>${userEmail}</strong>.</p>
                  <p style="color:#64748b;font-size:13px;">You can now close this tab and return to QACaptureTool.</p>
                </div>
              </body>
              </html>
            `);

            server.close();
            this.activeAuthServer = null;
            resolve({ success: true, email: userEmail });
          } catch (exchangeErr) {
            res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<html><body style="font-family:sans-serif;padding:30px;background:#0f172a;color:#f87171;"><h2>Token Exchange Failed</h2><p>${exchangeErr.message}</p></body></html>`);
            server.close();
            this.activeAuthServer = null;
            resolve({ success: false, error: exchangeErr.message });
          }
        } else {
          res.writeHead(404);
          res.end();
        }
      });

      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        this.activeAuthServer = server;
        const redirectUri = `http://127.0.0.1:${port}/callback`;
        const scope = encodeURIComponent('https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email');
        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent&state=${state}&code_challenge=${encodeURIComponent(codeChallenge)}&code_challenge_method=S256`;

        if (shell) {
          shell.openExternal(authUrl).catch(() => {
            if (process.platform === 'win32') {
              try {
                const { spawn } = require('child_process');
                const child = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', authUrl], {
                  detached: true,
                  stdio: 'ignore',
                  windowsHide: true
                });
                child.unref();
              } catch (_) {}
            }
          });
        }

        // Set a 3-minute timeout on the server
        setTimeout(() => {
          if (this.activeAuthServer === server) {
            try { server.close(); } catch (_) {}
            this.activeAuthServer = null;
            resolve({ success: false, error: 'OAuth authorization timed out (no response within 3 minutes).' });
          }
        }, 180000);
      });
    });
  }

  exchangeCodeForToken({ code, clientId, clientSecret, redirectUri, codeVerifier }) {
    return new Promise((resolve, reject) => {
      const fields = [
        `code=${encodeURIComponent(code)}`,
        `client_id=${encodeURIComponent(clientId)}`,
        `redirect_uri=${encodeURIComponent(redirectUri)}`,
        `grant_type=authorization_code`
      ];
      if (clientSecret) fields.push(`client_secret=${encodeURIComponent(clientSecret)}`);
      if (codeVerifier) fields.push(`code_verifier=${encodeURIComponent(codeVerifier)}`);
      const postData = fields.join('&');

      const options = {
        hostname: 'oauth2.googleapis.com',
        path: '/token',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData)
        },
        timeout: 10000
      };

      const req = https.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(body));
            } catch (e) {
              reject(new Error('Invalid token JSON from Google'));
            }
          } else {
            reject(new Error(`Failed to exchange code: ${body}`));
          }
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
  }

  refreshAccessToken() {
    const cfg = this.getConfig();
    if (!cfg.refreshToken || !cfg.clientId) {
      return Promise.reject(new Error('No refresh token or clientId available'));
    }

    return new Promise((resolve, reject) => {
      const fields = [
        `refresh_token=${encodeURIComponent(cfg.refreshToken)}`,
        `client_id=${encodeURIComponent(cfg.clientId)}`,
        `grant_type=refresh_token`
      ];
      if (cfg.clientSecret) fields.push(`client_secret=${encodeURIComponent(cfg.clientSecret)}`);
      const postData = fields.join('&');

      const options = {
        hostname: 'oauth2.googleapis.com',
        path: '/token',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData)
        },
        timeout: 10000
      };

      const req = https.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              const data = JSON.parse(body);
              this.saveDriveConfig({
                accessToken: data.access_token,
                tokenExpiry: Date.now() + ((data.expires_in || 3600) * 1000)
              });
              resolve(data.access_token);
            } catch (e) {
              reject(new Error('Invalid refresh token response'));
            }
          } else {
            reject(new Error(`Token refresh failed: ${body}`));
          }
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
  }

  async ensureValidAccessToken() {
    const cfg = this.getConfig();
    if (!cfg.connected) return null;
    if (cfg.accessToken === 'demo' || (cfg.accessToken && cfg.accessToken.startsWith('demo_')) || cfg.accessToken === 'test' || (cfg.accessToken && cfg.accessToken.startsWith('test_'))) {
      return cfg.accessToken;
    }
    const isExpired = !cfg.accessToken || (cfg.tokenExpiry && Date.now() > cfg.tokenExpiry - 60000);
    if (isExpired && cfg.refreshToken && cfg.clientId) {
      return await this.refreshAccessToken();
    }
    return cfg.accessToken;
  }

  disconnect() {
    if (this.activeAuthServer) {
      try { this.activeAuthServer.close(); } catch (_) {}
      this.activeAuthServer = null;
    }

    this.saveDriveConfig({
      connected: false,
      email: '',
      accessToken: '',
      refreshToken: '',
      tokenExpiry: 0
    });

    return { success: true };
  }

  getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
      case '.mp4': return 'video/mp4';
      case '.webm': return 'video/webm';
      case '.mov': return 'video/quicktime';
      case '.avi': return 'video/x-msvideo';
      case '.png': return 'image/png';
      case '.jpg':
      case '.jpeg': return 'image/jpeg';
      case '.gif': return 'image/gif';
      case '.md': return 'text/markdown';
      case '.json': return 'application/json';
      case '.vtt': return 'text/vtt';
      case '.srt': return 'text/plain';
      default: return 'application/octet-stream';
    }
  }

  async uploadAndShare(filePath, options = {}) {
    const policy = securityPolicyService.getSecurityPolicy();
    if (!policy.allowGoogleDrive) {
      return { success: false, disabledByPolicy: true, error: 'Google Drive upload is disabled by Corporate SI Policy.' };
    }

    const pathCheck = storageService.resolveSafeOutputPath(filePath, { mustExist: true, checkExtension: true });
    if (!pathCheck.valid) {
      return { success: false, error: pathCheck.error };
    }
    const safeFilePath = pathCheck.path;
    const makePublic = Boolean(options && options.makePublic);

    const cfg = this.getConfig();
    if (!cfg.connected || !cfg.accessToken) {
      return { success: false, error: 'Google Drive is not connected. Please connect your Google Drive account first.' };
    }

    const fileName = path.basename(safeFilePath);
    const mimeType = this.getMimeType(safeFilePath);
    const stat = fs.statSync(safeFilePath);
    const fileSize = stat.size;

    // Fast simulation for Demo / Test mode
    if (cfg.accessToken === 'demo' || cfg.accessToken.startsWith('demo_') || cfg.accessToken === 'test' || cfg.accessToken.startsWith('test_')) {
      const mockFileId = '1' + crypto.randomBytes(16).toString('hex');
      const shareUrl = `https://drive.google.com/file/d/${mockFileId}/view?usp=sharing`;
      return {
        success: true,
        fileId: mockFileId,
        fileName,
        fileSize,
        isPublic: makePublic,
        shareUrl,
        webViewLink: shareUrl,
        webContentLink: `https://drive.google.com/uc?id=${mockFileId}&export=download`,
        accountEmail: cfg.email || 'qa.tester@gmail.com',
        isDemo: true
      };
    }

    // Real Google Drive upload
    try {
      const validToken = await this.ensureValidAccessToken();
      const fileBuffer = fs.readFileSync(safeFilePath);
      const uploadedFile = await this.performMultipartUpload({
        accessToken: validToken || cfg.accessToken,
        fileName,
        mimeType,
        fileBuffer
      });

      const fileId = uploadedFile.id;

      // Keep uploaded evidence private by default; only set anyone-can-read if user explicitly opted in
      if (makePublic) {
        await this.setFilePublicPermission({
          accessToken: validToken || cfg.accessToken,
          fileId
        });
      }

      // Fetch shareable link
      const metadata = await this.getFileMetadata({
        accessToken: validToken || cfg.accessToken,
        fileId
      });

      const shareUrl = metadata.webViewLink || `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;

      return {
        success: true,
        fileId,
        fileName,
        fileSize,
        isPublic: makePublic,
        shareUrl,
        webViewLink: shareUrl,
        webContentLink: metadata.webContentLink || `https://drive.google.com/uc?id=${fileId}&export=download`,
        accountEmail: cfg.email
      };
    } catch (err) {
      console.error('[GoogleDriveService] Upload error:', err);
      return { success: false, error: `Upload failed: ${err.message}` };
    }
  }

  performMultipartUpload({ accessToken, fileName, mimeType, fileBuffer }) {
    return new Promise((resolve, reject) => {
      const boundary = '----QACaptureToolBoundary' + Date.now();
      const metadata = JSON.stringify({ name: fileName });

      const headerPart = Buffer.from(
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${metadata}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: ${mimeType}\r\n\r\n`
      );
      const footerPart = Buffer.from(`\r\n--${boundary}--\r\n`);
      const body = Buffer.concat([headerPart, fileBuffer, footerPart]);

      const options = {
        hostname: 'www.googleapis.com',
        path: '/upload/drive/v3/files?uploadType=multipart',
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
          'Content-Length': body.length,
          'User-Agent': 'QACaptureTool/1.0'
        },
        timeout: 60000
      };

      const req = https.request(options, (res) => {
        let respData = '';
        res.on('data', chunk => respData += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(respData));
            } catch (e) {
              reject(new Error('Invalid JSON from Google Drive upload'));
            }
          } else {
            reject(new Error(`Drive upload HTTP ${res.statusCode}: ${respData.slice(0, 200)}`));
          }
        });
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Drive upload timed out'));
      });

      req.write(body);
      req.end();
    });
  }

  setFilePublicPermission({ accessToken, fileId }) {
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify({
        role: 'reader',
        type: 'anyone'
      });

      const options = {
        hostname: 'www.googleapis.com',
        path: `/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          'User-Agent': 'QACaptureTool/1.0'
        },
        timeout: 15000
      };

      const req = https.request(options, (res) => {
        let respData = '';
        res.on('data', chunk => respData += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(respData));
            } catch (e) {
              resolve({});
            }
          } else {
            // Non-fatal if permission cannot be set immediately; share URL may still be valid
            console.warn(`[GoogleDriveService] Permission warning HTTP ${res.statusCode}:`, respData);
            resolve({});
          }
        });
      });

      req.on('error', (err) => {
        console.warn('[GoogleDriveService] setFilePublicPermission error:', err.message);
        resolve({});
      });

      req.write(payload);
      req.end();
    });
  }

  getFileMetadata({ accessToken, fileId }) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'www.googleapis.com',
        path: `/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,webViewLink,webContentLink`,
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'User-Agent': 'QACaptureTool/1.0'
        },
        timeout: 15000
      };

      const req = https.request(options, (res) => {
        let respData = '';
        res.on('data', chunk => respData += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(respData));
            } catch (e) {
              resolve({});
            }
          } else {
            resolve({});
          }
        });
      });

      req.on('error', () => resolve({}));
      req.end();
    });
  }
}

module.exports = new GoogleDriveService();
