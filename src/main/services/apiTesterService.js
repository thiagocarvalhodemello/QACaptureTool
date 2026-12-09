// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

const http = require('http');
const https = require('https');
const zlib = require('zlib');
const { URL } = require('url');

const MAX_RESPONSE_BYTES = 10 * 1024 * 1024; // 10 MB safety cap
const MAX_REDIRECTS = 5;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

function hasHeaderCaseInsensitive(headersObj, name) {
  const lower = name.toLowerCase();
  return Object.keys(headersObj).some((k) => k.toLowerCase() === lower);
}

function setHeaderIfAbsent(headersObj, name, value) {
  if (!hasHeaderCaseInsensitive(headersObj, name)) {
    headersObj[name] = value;
  }
}

function setHeaderOverwrite(headersObj, name, value) {
  const lower = name.toLowerCase();
  for (const existingKey of Object.keys(headersObj)) {
    if (existingKey.toLowerCase() === lower) {
      delete headersObj[existingKey];
    }
  }
  headersObj[name] = value;
}

function normalizeMethod(method) {
  const upper = String(method || 'GET').trim().toUpperCase();
  return ALLOWED_METHODS.has(upper) ? upper : 'GET';
}

function buildTargetUrl(rawUrl, params, auth) {
  let trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('URL da requisição é obrigatória.');
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    trimmed = `http://${trimmed}`;
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protocolo não suportado: ${parsed.protocol}. Utilize http:// ou https://.`);
  }

  if (Array.isArray(params)) {
    for (const item of params) {
      if (!item || item.enabled === false) continue;
      const k = String(item.key || '').trim();
      if (!k) continue;
      parsed.searchParams.append(k, item.value !== undefined && item.value !== null ? String(item.value) : '');
    }
  }

  if (auth && auth.type === 'apikey' && auth.apiKeyIn === 'query') {
    const keyName = String(auth.apiKeyName || '').trim();
    if (keyName) {
      parsed.searchParams.set(keyName, String(auth.apiKeyValue || ''));
    }
  }

  return parsed;
}

function buildHeadersAndBody(spec, method) {
  const headers = {};

  if (Array.isArray(spec.headers)) {
    for (const h of spec.headers) {
      if (!h || h.enabled === false) continue;
      const k = String(h.key || '').trim();
      if (!k) continue;
      setHeaderOverwrite(headers, k, h.value !== undefined && h.value !== null ? String(h.value) : '');
    }
  }

  setHeaderIfAbsent(headers, 'User-Agent', 'QACaptureTool-APITester/1.5');
  setHeaderIfAbsent(headers, 'Accept', '*/*');
  setHeaderIfAbsent(headers, 'Accept-Encoding', 'gzip, deflate, br');

  const auth = spec.auth || {};
  if (auth.type === 'bearer' && auth.token) {
    setHeaderOverwrite(headers, 'Authorization', `Bearer ${String(auth.token).trim()}`);
  } else if (auth.type === 'basic' && (auth.username || auth.password)) {
    const encoded = Buffer.from(`${auth.username || ''}:${auth.password || ''}`, 'utf8').toString('base64');
    setHeaderOverwrite(headers, 'Authorization', `Basic ${encoded}`);
  } else if (auth.type === 'apikey' && auth.apiKeyIn !== 'query') {
    const keyName = String(auth.apiKeyName || '').trim();
    if (keyName) {
      setHeaderOverwrite(headers, keyName, String(auth.apiKeyValue || ''));
    }
  }

  let bodyBuffer = null;
  const bodyType = String(spec.bodyType || 'none').toLowerCase();
  const canHaveBody = method !== 'GET' && method !== 'HEAD';

  if (canHaveBody && bodyType !== 'none') {
    if (bodyType === 'form') {
      const formParams = new URLSearchParams();
      if (Array.isArray(spec.formFields)) {
        for (const f of spec.formFields) {
          if (!f || f.enabled === false) continue;
          const k = String(f.key || '').trim();
          if (!k) continue;
          formParams.append(k, f.value !== undefined && f.value !== null ? String(f.value) : '');
        }
      }
      bodyBuffer = Buffer.from(formParams.toString(), 'utf8');
      setHeaderIfAbsent(headers, 'Content-Type', 'application/x-www-form-urlencoded; charset=utf-8');
    } else {
      const rawBody = spec.body !== undefined && spec.body !== null ? String(spec.body) : '';
      bodyBuffer = Buffer.from(rawBody, 'utf8');
      if (bodyType === 'json') {
        setHeaderIfAbsent(headers, 'Content-Type', 'application/json; charset=utf-8');
      } else if (bodyType === 'xml') {
        setHeaderIfAbsent(headers, 'Content-Type', 'application/xml; charset=utf-8');
      } else {
        setHeaderIfAbsent(headers, 'Content-Type', 'text/plain; charset=utf-8');
      }
    }
    setHeaderOverwrite(headers, 'Content-Length', String(bodyBuffer.length));
  }

  return { headers, bodyBuffer };
}

function decompressBuffer(buffer, encodingHeader) {
  const enc = String(encodingHeader || '').toLowerCase().trim();
  if (!buffer || buffer.length === 0 || !enc || enc === 'identity') {
    return buffer;
  }
  try {
    if (enc.includes('gzip')) return zlib.gunzipSync(buffer);
    if (enc.includes('deflate')) {
      try {
        return zlib.inflateSync(buffer);
      } catch (_) {
        return zlib.inflateRawSync(buffer);
      }
    }
    if (enc.includes('br') && typeof zlib.brotliDecompressSync === 'function') {
      return zlib.brotliDecompressSync(buffer);
    }
  } catch (err) {
    console.warn(`[ApiTester] Failed to decompress (${enc}):`, err.message);
  }
  return buffer;
}

function performSingleHttpCall({ urlObj, method, headers, bodyBuffer, timeoutMs, ignoreSsl }) {
  return new Promise((resolve, reject) => {
    const isHttps = urlObj.protocol === 'https:';
    const transport = isHttps ? https : http;

    const reqOptions = {
      protocol: urlObj.protocol,
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: `${urlObj.pathname}${urlObj.search}`,
      method,
      headers,
      timeout: timeoutMs
    };

    if (isHttps && ignoreSsl) {
      reqOptions.rejectUnauthorized = false;
    }

    const req = transport.request(reqOptions, (res) => {
      const chunks = [];
      let receivedBytes = 0;
      let truncated = false;

      res.on('data', (chunk) => {
        if (receivedBytes + chunk.length > MAX_RESPONSE_BYTES) {
          const remaining = MAX_RESPONSE_BYTES - receivedBytes;
          if (remaining > 0) {
            chunks.push(chunk.subarray(0, remaining));
            receivedBytes += remaining;
          }
          truncated = true;
          res.destroy();
          return;
        }
        chunks.push(chunk);
        receivedBytes += chunk.length;
      });

      res.on('end', () => {
        const rawBuf = Buffer.concat(chunks);
        resolve({
          status: res.statusCode || 0,
          statusText: res.statusMessage || '',
          headers: res.headers || {},
          rawBuf,
          sizeBytes: rawBuf.length,
          truncated
        });
      });

      res.on('close', () => {
        if (truncated) {
          const rawBuf = Buffer.concat(chunks);
          resolve({
            status: res.statusCode || 0,
            statusText: res.statusMessage || '',
            headers: res.headers || {},
            rawBuf,
            sizeBytes: rawBuf.length,
            truncated: true
          });
        }
      });

      res.on('error', (err) => {
        reject(err);
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error(`Timeout após ${timeoutMs} ms`));
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (bodyBuffer && bodyBuffer.length > 0) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}

async function executeRequest(spec = {}) {
  const start = Date.now();
  try {
    const initialMethod = normalizeMethod(spec.method);
    const initialUrl = buildTargetUrl(spec.url, spec.params, spec.auth);
    const { headers, bodyBuffer } = buildHeadersAndBody(spec, initialMethod);

    const parsedTimeout = Number(spec.timeoutMs);
    const timeoutMs = Number.isFinite(parsedTimeout)
      ? Math.max(1000, Math.min(120000, Math.round(parsedTimeout)))
      : 30000;

    const ignoreSsl = Boolean(spec.ignoreSsl);
    const followRedirects = spec.followRedirects !== false;

    let currentUrl = initialUrl;
    let currentMethod = initialMethod;
    let currentHeaders = { ...headers };
    let currentBody = bodyBuffer;
    let redirectCount = 0;
    let resPayload = null;

    while (true) {
      resPayload = await performSingleHttpCall({
        urlObj: currentUrl,
        method: currentMethod,
        headers: currentHeaders,
        bodyBuffer: currentBody,
        timeoutMs,
        ignoreSsl
      });

      const isRedirect = [301, 302, 303, 307, 308].includes(resPayload.status);
      const locationHeader = resPayload.headers?.location;
      if (!followRedirects || !isRedirect || !locationHeader || redirectCount >= MAX_REDIRECTS) {
        break;
      }

      const nextUrl = new URL(String(locationHeader), currentUrl);
      if (nextUrl.origin !== currentUrl.origin) {
        // Strip Authorization on cross-origin redirect
        for (const k of Object.keys(currentHeaders)) {
          if (k.toLowerCase() === 'authorization') {
            delete currentHeaders[k];
          }
        }
      }

      if (resPayload.status === 303 || ((resPayload.status === 301 || resPayload.status === 302) && currentMethod === 'POST')) {
        currentMethod = 'GET';
        currentBody = null;
        for (const k of Object.keys(currentHeaders)) {
          if (k.toLowerCase() === 'content-length' || k.toLowerCase() === 'content-type') {
            delete currentHeaders[k];
          }
        }
      }

      currentUrl = nextUrl;
      redirectCount += 1;
    }

    const durationMs = Date.now() - start;
    const decodedBuf = decompressBuffer(resPayload.rawBuf, resPayload.headers['content-encoding']);
    const bodyText = decodedBuf.toString('utf8');
    const contentType = String(resPayload.headers['content-type'] || '');

    let prettyBody = bodyText;
    let isJson = false;
    const trimmedBody = bodyText.trim();
    const looksLikeJson = contentType.toLowerCase().includes('json')
      || trimmedBody.startsWith('{')
      || trimmedBody.startsWith('[');

    if (looksLikeJson && trimmedBody.length > 0) {
      try {
        const parsed = JSON.parse(trimmedBody);
        prettyBody = JSON.stringify(parsed, null, 2);
        isJson = true;
      } catch (_) {
        prettyBody = bodyText;
      }
    }

    return {
      success: true,
      status: resPayload.status,
      statusText: resPayload.statusText,
      ok: resPayload.status >= 200 && resPayload.status < 300,
      durationMs,
      sizeBytes: resPayload.sizeBytes,
      truncated: Boolean(resPayload.truncated),
      headers: resPayload.headers,
      body: bodyText,
      prettyBody,
      isJson,
      contentType,
      finalUrl: currentUrl.toString(),
      redirectCount,
      error: null
    };
  } catch (err) {
    return {
      success: false,
      status: 0,
      statusText: '',
      ok: false,
      durationMs: Date.now() - start,
      sizeBytes: 0,
      truncated: false,
      headers: {},
      body: '',
      prettyBody: '',
      isJson: false,
      contentType: '',
      finalUrl: spec.url || '',
      redirectCount: 0,
      error: err && err.message ? err.message : String(err)
    };
  }
}

module.exports = {
  executeRequest,
  normalizeMethod,
  buildTargetUrl
};
