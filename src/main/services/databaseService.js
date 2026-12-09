// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

const DEFAULT_PORTS = {
  mssql: 1433,
  mysql: 3306,
  postgres: 5432
};

const DESTRUCTIVE_KEYWORDS = [
  'DELETE',
  'UPDATE',
  'DROP',
  'TRUNCATE',
  'ALTER',
  'INSERT',
  'MERGE',
  'CREATE',
  'GRANT',
  'REVOKE',
  'EXEC',
  'EXECUTE'
];

const DESTRUCTIVE_REGEX = new RegExp(`\\b(${DESTRUCTIVE_KEYWORDS.join('|')})\\b`, 'gi');

function stripSqlCommentsAndLiterals(sql) {
  const src = String(sql || '');
  let out = '';
  let i = 0;
  const len = src.length;

  while (i < len) {
    const ch = src[i];
    const next = i + 1 < len ? src[i + 1] : '';

    // Single-line -- comment
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < len && src[i] !== '\n') i++;
      out += ' ';
      continue;
    }

    // MySQL # comment
    if (ch === '#') {
      i += 1;
      while (i < len && src[i] !== '\n') i++;
      out += ' ';
      continue;
    }

    // Block /* ... */ comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i + 1 < len && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }

    // Single-quoted string literal ('...') handling '' and \'
    if (ch === "'") {
      i += 1;
      while (i < len) {
        if (src[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (src[i] === "'" && i + 1 < len && src[i + 1] === "'") {
          i += 2;
          continue;
        }
        if (src[i] === "'") {
          i += 1;
          break;
        }
        i += 1;
      }
      out += ' ';
      continue;
    }

    // Double-quoted identifier/string ("...") handling "" and \"
    if (ch === '"') {
      i += 1;
      while (i < len) {
        if (src[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (src[i] === '"' && i + 1 < len && src[i + 1] === '"') {
          i += 2;
          continue;
        }
        if (src[i] === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      out += ' ';
      continue;
    }

    // Bracketed identifier [...]
    if (ch === '[') {
      i += 1;
      while (i < len && src[i] !== ']') i++;
      i += 1;
      out += ' ';
      continue;
    }

    // Backtick identifier `...`
    if (ch === '`') {
      i += 1;
      while (i < len && src[i] !== '`') i++;
      i += 1;
      out += ' ';
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

function analyzeSqlSafety(sql) {
  const cleaned = stripSqlCommentsAndLiterals(sql);
  const matches = cleaned.match(DESTRUCTIVE_REGEX) || [];
  const seen = [];
  for (const m of matches) {
    const upper = m.toUpperCase();
    if (!seen.includes(upper)) {
      seen.push(upper);
    }
  }
  return {
    isDestructive: seen.length > 0,
    matchedKeywords: seen,
    firstKeyword: seen[0] || null
  };
}

function serializeCellValue(val) {
  if (val === undefined || val === null) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? String(val) : val.toISOString();
  }
  if (Buffer.isBuffer(val)) {
    const limit = Math.min(val.length, 128);
    const hex = val.subarray(0, limit).toString('hex');
    return val.length > 128 ? `0x${hex}... (${val.length} bytes)` : `0x${hex}`;
  }
  if (typeof val === 'bigint') {
    return val.toString();
  }
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val);
    } catch (_) {
      return String(val);
    }
  }
  return val;
}

function normalizeEngine(engine) {
  const raw = String(engine || 'mssql').trim().toLowerCase();
  if (raw === 'sqlserver' || raw === 'mssql') return 'mssql';
  if (raw === 'mysql' || raw === 'mariadb') return 'mysql';
  if (raw === 'postgres' || raw === 'postgresql' || raw === 'pg') return 'postgres';
  throw new Error(`Banco de dados não suportado: ${engine}`);
}

function normalizeTimeoutMs(profile) {
  const sec = Number(profile?.timeoutSeconds);
  const ms = Number(profile?.timeoutMs);
  if (Number.isFinite(ms) && ms > 0) return Math.max(1000, Math.min(120000, Math.round(ms)));
  if (Number.isFinite(sec) && sec > 0) return Math.max(1000, Math.min(120000, Math.round(sec * 1000)));
  return 15000;
}

function normalizeRowsFromObjects(records, columnsInput, maxRows) {
  const totalRows = Array.isArray(records) ? records.length : 0;
  const sliced = Array.isArray(records) ? records.slice(0, maxRows) : [];
  let columns = Array.isArray(columnsInput) ? columnsInput.filter(Boolean) : [];

  if (columns.length === 0 && sliced.length > 0) {
    const keySet = new Set();
    for (const row of sliced) {
      if (row && typeof row === 'object') {
        for (const k of Object.keys(row)) keySet.add(k);
      }
    }
    columns = Array.from(keySet);
  }

  const rows = sliced.map((record) => {
    const out = {};
    for (const col of columns) {
      out[col] = serializeCellValue(record ? record[col] : null);
    }
    return out;
  });

  return {
    columns,
    rows,
    totalRows,
    returnedRows: rows.length,
    truncated: totalRows > maxRows
  };
}

function validateProfile(profile) {
  if (!profile || typeof profile !== 'object') {
    throw new Error('Configuração de conexão inválida.');
  }
  const engine = normalizeEngine(profile.engine);
  const host = String(profile.host || '').trim();
  if (!host) {
    throw new Error('Informe o IP ou Hostname do servidor.');
  }
  const portRaw = profile.port !== undefined && profile.port !== null && String(profile.port).trim() !== ''
    ? Number(profile.port)
    : DEFAULT_PORTS[engine];
  const port = Number.isFinite(portRaw) && portRaw > 0 && portRaw <= 65535
    ? Math.round(portRaw)
    : DEFAULT_PORTS[engine];

  return {
    engine,
    host,
    port,
    hasExplicitPort: profile.port !== undefined && profile.port !== null && String(profile.port).trim() !== '',
    database: String(profile.database || '').trim(),
    instanceName: String(profile.instanceName || '').trim(),
    user: String(profile.user || '').trim(),
    password: profile.password !== undefined && profile.password !== null ? String(profile.password) : '',
    ssl: Boolean(profile.ssl),
    trustServerCertificate: profile.trustServerCertificate !== false,
    timeoutMs: normalizeTimeoutMs(profile)
  };
}

function buildMssqlConfig(cfg) {
  const poolConfig = {
    server: cfg.host,
    user: cfg.user,
    password: cfg.password,
    connectionTimeout: cfg.timeoutMs,
    requestTimeout: Math.max(cfg.timeoutMs, 30000),
    options: {
      encrypt: cfg.ssl,
      trustServerCertificate: cfg.trustServerCertificate
    }
  };

  if (cfg.database) {
    poolConfig.database = cfg.database;
  }

  if (cfg.instanceName) {
    poolConfig.options.instanceName = cfg.instanceName;
    if (cfg.hasExplicitPort) {
      poolConfig.port = cfg.port;
    }
  } else {
    poolConfig.port = cfg.port;
  }

  return poolConfig;
}

function buildMysqlConfig(cfg) {
  const connConfig = {
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    connectTimeout: cfg.timeoutMs,
    multipleStatements: false
  };
  if (cfg.database) {
    connConfig.database = cfg.database;
  }
  if (cfg.ssl) {
    connConfig.ssl = {
      rejectUnauthorized: !cfg.trustServerCertificate
    };
  }
  return connConfig;
}

function buildPostgresConfig(cfg) {
  const clientConfig = {
    host: cfg.host,
    port: cfg.port,
    user: cfg.user || undefined,
    password: cfg.password || undefined,
    connectionTimeoutMillis: cfg.timeoutMs,
    statement_timeout: Math.max(cfg.timeoutMs, 30000)
  };
  if (cfg.database) {
    clientConfig.database = cfg.database;
  }
  if (cfg.ssl) {
    clientConfig.ssl = {
      rejectUnauthorized: !cfg.trustServerCertificate
    };
  }
  return clientConfig;
}

async function testConnection(profile) {
  const start = Date.now();
  try {
    const cfg = validateProfile(profile);
    let serverVersion = '';

    if (cfg.engine === 'mssql') {
      const mssql = require('mssql');
      const pool = new mssql.ConnectionPool(buildMssqlConfig(cfg));
      try {
        await pool.connect();
        const res = await pool.request().query('SELECT @@VERSION AS version');
        serverVersion = String(res?.recordset?.[0]?.version || '').split('\n')[0].trim();
      } finally {
        try { await pool.close(); } catch (_) {}
      }
    } else if (cfg.engine === 'mysql') {
      const mysql = require('mysql2/promise');
      const conn = await mysql.createConnection(buildMysqlConfig(cfg));
      try {
        const [rows] = await conn.query('SELECT VERSION() AS version');
        serverVersion = String(rows?.[0]?.version || '').trim();
      } finally {
        try { await conn.end(); } catch (_) {}
      }
    } else if (cfg.engine === 'postgres') {
      const { Client } = require('pg');
      const client = new Client(buildPostgresConfig(cfg));
      try {
        await client.connect();
        const res = await client.query('SELECT version() AS version');
        serverVersion = String(res?.rows?.[0]?.version || '').split(',')[0].trim();
      } finally {
        try { await client.end(); } catch (_) {}
      }
    }

    return {
      success: true,
      durationMs: Date.now() - start,
      serverVersion: serverVersion || `${cfg.engine.toUpperCase()} conectado`,
      error: null
    };
  } catch (err) {
    return {
      success: false,
      durationMs: Date.now() - start,
      serverVersion: '',
      error: err && err.message ? err.message : String(err)
    };
  }
}

async function executeQuery(payload = {}) {
  const start = Date.now();
  try {
    const cfg = validateProfile(payload.profile);
    const query = String(payload.query || '').trim();
    if (!query) {
      throw new Error('Digite ou cole uma query SQL para executar.');
    }

    const safeMode = payload.safeMode !== false;
    const confirmedDestructive = Boolean(payload.confirmedDestructive);
    const maxRowsRaw = Number(payload.maxRows);
    const maxRows = Number.isFinite(maxRowsRaw) ? Math.max(1, Math.min(10000, Math.round(maxRowsRaw))) : 1000;

    const safety = analyzeSqlSafety(query);
    if (safeMode && safety.isDestructive && !confirmedDestructive) {
      return {
        success: false,
        requiresConfirmation: true,
        matchedKeywords: safety.matchedKeywords,
        durationMs: Date.now() - start,
        resultSets: [],
        rowsAffected: 0,
        command: safety.firstKeyword || '',
        error: null
      };
    }

    let resultSets = [];
    let rowsAffected = 0;
    let command = safety.firstKeyword || 'QUERY';

    if (cfg.engine === 'mssql') {
      const mssql = require('mssql');
      const pool = new mssql.ConnectionPool(buildMssqlConfig(cfg));
      try {
        await pool.connect();
        const req = pool.request();
        const res = await req.query(query);
        const sets = Array.isArray(res?.recordsets) ? res.recordsets : (res?.recordset ? [res.recordset] : []);
        resultSets = sets.map((set) => {
          const cols = set?.columns ? Object.keys(set.columns) : [];
          return normalizeRowsFromObjects(Array.from(set || []), cols, maxRows);
        });
        if (Array.isArray(res?.rowsAffected)) {
          rowsAffected = res.rowsAffected.reduce((acc, n) => acc + (Number(n) || 0), 0);
        }
      } finally {
        try { await pool.close(); } catch (_) {}
      }
    } else if (cfg.engine === 'mysql') {
      const mysql = require('mysql2/promise');
      const conn = await mysql.createConnection(buildMysqlConfig(cfg));
      try {
        const [result, fields] = await conn.query(query);
        if (Array.isArray(result)) {
          if (result.length > 0 && Array.isArray(result[0])) {
            // Multiple result sets returned by stored procedure
            resultSets = result
              .filter((r) => Array.isArray(r))
              .map((r, idx) => {
                const fieldMeta = Array.isArray(fields) && Array.isArray(fields[idx]) ? fields[idx].map((f) => f?.name).filter(Boolean) : [];
                return normalizeRowsFromObjects(r, fieldMeta, maxRows);
              });
          } else {
            const colNames = Array.isArray(fields) ? fields.map((f) => f?.name).filter(Boolean) : [];
            resultSets = [normalizeRowsFromObjects(result, colNames, maxRows)];
          }
        } else if (result && typeof result === 'object') {
          rowsAffected = Number(result.affectedRows) || 0;
          resultSets = [{
            columns: ['affectedRows', 'insertId', 'changedRows', 'warningStatus'],
            rows: [{
              affectedRows: Number(result.affectedRows) || 0,
              insertId: Number(result.insertId) || 0,
              changedRows: Number(result.changedRows) || 0,
              warningStatus: Number(result.warningStatus) || 0
            }],
            totalRows: 1,
            returnedRows: 1,
            truncated: false
          }];
        }
      } finally {
        try { await conn.end(); } catch (_) {}
      }
    } else if (cfg.engine === 'postgres') {
      const { Client } = require('pg');
      const client = new Client(buildPostgresConfig(cfg));
      try {
        await client.connect();
        const res = await client.query(query);
        const list = Array.isArray(res) ? res : [res];
        for (const r of list) {
          const cols = Array.isArray(r?.fields) ? r.fields.map((f) => f?.name).filter(Boolean) : [];
          if (Array.isArray(r?.rows) && (r.rows.length > 0 || cols.length > 0)) {
            resultSets.push(normalizeRowsFromObjects(r.rows, cols, maxRows));
          }
          if (typeof r?.rowCount === 'number') {
            rowsAffected += r.rowCount;
          }
          if (r?.command) {
            command = r.command;
          }
        }
      } finally {
        try { await client.end(); } catch (_) {}
      }
    }

    return {
      success: true,
      requiresConfirmation: false,
      matchedKeywords: [],
      durationMs: Date.now() - start,
      resultSets,
      rowsAffected,
      command,
      error: null
    };
  } catch (err) {
    return {
      success: false,
      requiresConfirmation: false,
      matchedKeywords: [],
      durationMs: Date.now() - start,
      resultSets: [],
      rowsAffected: 0,
      command: '',
      error: err && err.message ? err.message : String(err)
    };
  }
}

module.exports = {
  DEFAULT_PORTS,
  DESTRUCTIVE_KEYWORDS,
  analyzeSqlSafety,
  serializeCellValue,
  testConnection,
  executeQuery
};
