// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IntegrationHelpers = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_DB_PORTS = {
    mssql: 1433,
    mysql: 3306,
    postgres: 5432
  };

  function formatByteSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function shellSingleQuote(str) {
    return `'${String(str).replace(/'/g, "'\\''")}'`;
  }

  function appendUrlParams(rawUrl, params, auth) {
    let base = String(rawUrl || '').trim();
    if (!base) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(base)) {
      base = `http://${base}`;
    }
    try {
      const urlObj = new URL(base);
      if (Array.isArray(params)) {
        for (const p of params) {
          if (!p || p.enabled === false) continue;
          const k = String(p.key || '').trim();
          if (!k) continue;
          urlObj.searchParams.append(k, p.value !== undefined && p.value !== null ? String(p.value) : '');
        }
      }
      if (auth && auth.type === 'apikey' && auth.apiKeyIn === 'query') {
        const keyName = String(auth.apiKeyName || '').trim();
        if (keyName) urlObj.searchParams.set(keyName, String(auth.apiKeyValue || ''));
      }
      return urlObj.toString();
    } catch (_) {
      return rawUrl;
    }
  }

  function buildCurlCommand(spec = {}) {
    const method = String(spec.method || 'GET').trim().toUpperCase();
    const targetUrl = appendUrlParams(spec.url || 'https://api.example.com', spec.params, spec.auth);
    const parts = [`curl -X ${method} ${shellSingleQuote(targetUrl)}`];

    if (spec.ignoreSsl) {
      parts.push('-k');
    }

    const headers = {};
    if (Array.isArray(spec.headers)) {
      for (const h of spec.headers) {
        if (!h || h.enabled === false) continue;
        const k = String(h.key || '').trim();
        if (!k) continue;
        headers[k] = h.value !== undefined && h.value !== null ? String(h.value) : '';
      }
    }

    const auth = spec.auth || {};
    if (auth.type === 'bearer' && auth.token) {
      headers.Authorization = `Bearer ${String(auth.token).trim()}`;
    } else if (auth.type === 'basic' && (auth.username || auth.password)) {
      parts.push(`-u ${shellSingleQuote(`${auth.username || ''}:${auth.password || ''}`)}`);
    } else if (auth.type === 'apikey' && auth.apiKeyIn !== 'query' && auth.apiKeyName) {
      headers[String(auth.apiKeyName).trim()] = String(auth.apiKeyValue || '');
    }

    const canHaveBody = method !== 'GET' && method !== 'HEAD';
    const bodyType = String(spec.bodyType || 'none').toLowerCase();
    let dataPayload = '';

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
        dataPayload = formParams.toString();
        if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
          headers['Content-Type'] = 'application/x-www-form-urlencoded';
        }
      } else {
        dataPayload = String(spec.body || '');
        if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
          if (bodyType === 'json') headers['Content-Type'] = 'application/json';
          else if (bodyType === 'xml') headers['Content-Type'] = 'application/xml';
          else headers['Content-Type'] = 'text/plain';
        }
      }
    }

    for (const [k, v] of Object.entries(headers)) {
      parts.push(`-H ${shellSingleQuote(`${k}: ${v}`)}`);
    }

    if (canHaveBody && bodyType !== 'none' && dataPayload !== '') {
      parts.push(`--data-raw ${shellSingleQuote(dataPayload)}`);
    }

    return parts.join(' \\\n  ');
  }

  function tokenizeShellArgs(input) {
    const cleaned = String(input || '').replace(/\\\r?\n/g, ' ').trim();
    const tokens = [];
    let current = '';
    let quote = null;
    let i = 0;

    while (i < cleaned.length) {
      const ch = cleaned[i];
      if (quote === "'") {
        if (ch === "'") {
          quote = null;
        } else {
          current += ch;
        }
      } else if (quote === '"') {
        if (ch === '\\' && i + 1 < cleaned.length && ['"', '\\', '$', '`'].includes(cleaned[i + 1])) {
          i += 1;
          current += cleaned[i];
        } else if (ch === '"') {
          quote = null;
        } else {
          current += ch;
        }
      } else {
        if (ch === "'" || ch === '"') {
          quote = ch;
        } else if (/\s/.test(ch)) {
          if (current.length > 0) {
            tokens.push(current);
            current = '';
          }
        } else if (ch === '\\' && i + 1 < cleaned.length) {
          i += 1;
          current += cleaned[i];
        } else {
          current += ch;
        }
      }
      i += 1;
    }

    if (current.length > 0) {
      tokens.push(current);
    }
    return tokens;
  }

  function parseCurlCommand(curlStr) {
    const tokens = tokenizeShellArgs(curlStr);
    if (tokens.length === 0) {
      throw new Error('Comando cURL vazio.');
    }

    let idx = 0;
    if (/^curl(\.exe)?$/i.test(tokens[0])) {
      idx = 1;
    }

    let method = '';
    let url = '';
    const headers = [];
    const bodyChunks = [];
    let auth = { type: 'none', token: '', username: '', password: '', apiKeyName: '', apiKeyValue: '', apiKeyIn: 'header' };
    let ignoreSsl = false;

    while (idx < tokens.length) {
      const tok = tokens[idx];
      if (tok === '-X' || tok === '--request') {
        method = String(tokens[idx + 1] || 'GET').toUpperCase();
        idx += 2;
      } else if (tok === '-H' || tok === '--header') {
        const rawHeader = String(tokens[idx + 1] || '');
        const colonIdx = rawHeader.indexOf(':');
        if (colonIdx > 0) {
          const k = rawHeader.slice(0, colonIdx).trim();
          const v = rawHeader.slice(colonIdx + 1).trim();
          if (k.toLowerCase() === 'authorization' && /^bearer\s+/i.test(v)) {
            auth = { ...auth, type: 'bearer', token: v.replace(/^bearer\s+/i, '').trim() };
          } else {
            headers.push({ key: k, value: v, enabled: true });
          }
        }
        idx += 2;
      } else if (tok === '-d' || tok === '--data' || tok === '--data-raw' || tok === '--data-binary' || tok === '--data-urlencode') {
        bodyChunks.push(String(tokens[idx + 1] || ''));
        idx += 2;
      } else if (tok === '-u' || tok === '--user') {
        const pair = String(tokens[idx + 1] || '');
        const sep = pair.indexOf(':');
        auth = {
          ...auth,
          type: 'basic',
          username: sep >= 0 ? pair.slice(0, sep) : pair,
          password: sep >= 0 ? pair.slice(sep + 1) : ''
        };
        idx += 2;
      } else if (tok === '-k' || tok === '--insecure') {
        ignoreSsl = true;
        idx += 1;
      } else if (tok === '--url') {
        url = String(tokens[idx + 1] || '');
        idx += 2;
      } else if (!tok.startsWith('-') && !url) {
        url = tok;
        idx += 1;
      } else {
        idx += 1;
      }
    }

    if (!url) {
      throw new Error('URL não encontrada no comando cURL.');
    }

    const body = bodyChunks.join('&');
    if (!method) {
      method = body ? 'POST' : 'GET';
    }

    let params = [];
    let cleanUrl = url;
    try {
      const parsedUrl = new URL(url);
      for (const [k, v] of parsedUrl.searchParams.entries()) {
        params.push({ key: k, value: v, enabled: true });
      }
      parsedUrl.search = '';
      cleanUrl = parsedUrl.toString();
    } catch (_) {}

    const ctHeader = headers.find((h) => h.key.toLowerCase() === 'content-type')?.value.toLowerCase() || '';
    let bodyType = 'none';
    if (body) {
      if (ctHeader.includes('x-www-form-urlencoded')) {
        bodyType = 'form';
      } else if (ctHeader.includes('xml')) {
        bodyType = 'xml';
      } else if (ctHeader.includes('json') || body.trim().startsWith('{') || body.trim().startsWith('[')) {
        bodyType = 'json';
      } else {
        bodyType = 'text';
      }
    }

    let formFields = [];
    if (bodyType === 'form' && body) {
      const sp = new URLSearchParams(body);
      for (const [k, v] of sp.entries()) {
        formFields.push({ key: k, value: v, enabled: true });
      }
    }

    return {
      method,
      url: cleanUrl,
      params,
      headers,
      auth,
      bodyType,
      body: bodyType === 'form' ? '' : body,
      formFields,
      ignoreSsl
    };
  }

  function escapeCsvCell(val) {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function resultsToCsv(columns, rows, options = {}) {
    const cols = Array.isArray(columns) ? columns : [];
    const data = Array.isArray(rows) ? rows : [];
    const lines = [cols.map(escapeCsvCell).join(',')];
    for (const row of data) {
      lines.push(cols.map((col) => escapeCsvCell(row ? row[col] : '')).join(','));
    }
    const content = lines.join('\r\n');
    return options.includeBom !== false ? `\uFEFF${content}` : content;
  }

  function filterResultRows(columns, rows, query) {
    const list = Array.isArray(rows) ? rows : [];
    const term = String(query || '').trim().toLowerCase();
    if (!term) return list;
    const cols = Array.isArray(columns) ? columns : [];
    return list.filter((row) => {
      if (!row || typeof row !== 'object') return false;
      const keys = cols.length > 0 ? cols : Object.keys(row);
      return keys.some((k) => {
        const val = row[k];
        if (val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(term);
      });
    });
  }

  return {
    DEFAULT_DB_PORTS,
    formatByteSize,
    buildCurlCommand,
    parseCurlCommand,
    resultsToCsv,
    filterResultRows
  };
});
