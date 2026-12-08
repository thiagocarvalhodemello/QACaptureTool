// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.QrCodeGenerator = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Standard ISO/IEC 18004 tables (adapted from Reference QR Code algorithm, Versions 1..40, ECC L/M/Q/H)
  const ECC_LEVEL_INDEX = { L: 0, M: 1, Q: 2, H: 3 };
  const ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  const ECC_CODEWORDS_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], // L
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28], // M
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], // Q
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]  // H
  ];

  const NUM_ERROR_CORRECTION_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25], // L
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49], // M
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68], // Q
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]  // H
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(String(str || '')));
    }
    if (typeof Buffer !== 'undefined') {
      return Array.from(Buffer.from(String(str || ''), 'utf8'));
    }
    const encoded = unescape(encodeURIComponent(String(str || '')));
    const bytes = [];
    for (let i = 0; i < encoded.length; i++) bytes.push(encoded.charCodeAt(i));
    return bytes;
  }

  function appendBits(val, len, bitBuf) {
    for (let i = len - 1; i >= 0; i--) {
      bitBuf.push((val >>> i) & 1);
    }
  }

  function getNumRawDataModules(version) {
    let result = (16 * version + 128) * version + 64;
    if (version >= 2) {
      const numAlign = Math.floor(version / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (version >= 7) result -= 36;
    }
    return result;
  }

  function getNumDataCodewords(version, eccIdx) {
    return Math.floor(getNumRawDataModules(version) / 8)
      - ECC_CODEWORDS_PER_BLOCK[eccIdx][version] * NUM_ERROR_CORRECTION_BLOCKS[eccIdx][version];
  }

  function reedSolomonMultiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function reedSolomonComputeDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < result.length; j++) {
        result[j] = reedSolomonMultiply(result[j], root);
        if (j + 1 < result.length) {
          result[j] ^= result[j + 1];
        }
      }
      root = reedSolomonMultiply(root, 0x02);
    }
    return result;
  }

  function reedSolomonComputeRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (const b of data) {
      const factor = b ^ result.shift();
      result.push(0);
      for (let i = 0; i < divisor.length; i++) {
        result[i] ^= reedSolomonMultiply(divisor[i], factor);
      }
    }
    return result;
  }

  function getAlignmentPatternPositions(version) {
    if (version === 1) return [];
    const numAlign = Math.floor(version / 7) + 2;
    const step = (version === 32) ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = version * 4 + 10; result.length < numAlign; pos -= step) {
      result.splice(1, 0, pos);
    }
    return result;
  }

  function addEccAndInterleave(dataBytes, version, eccIdx) {
    const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[eccIdx][version];
    const blockEccLen = ECC_CODEWORDS_PER_BLOCK[eccIdx][version];
    const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
    const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);

    const blocks = [];
    const rsDiv = reedSolomonComputeDivisor(blockEccLen);
    let k = 0;
    for (let i = 0; i < numBlocks; i++) {
      const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      const dat = dataBytes.slice(k, k + datLen);
      k += datLen;
      const ecc = reedSolomonComputeRemainder(dat, rsDiv);
      if (i < numShortBlocks) dat.push(0);
      blocks.push(dat.concat(ecc));
    }

    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      for (let j = 0; j < blocks.length; j++) {
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) {
          result.push(blocks[j][i]);
        }
      }
    }
    return result;
  }

  function getPenaltyScore(modules) {
    const size = modules.length;
    let penalty = 0;
    const PENALTY_N1 = 3;
    const PENALTY_N2 = 3;
    const PENALTY_N3 = 40;
    const PENALTY_N4 = 10;

    // Helper for finder-like run score
    const countRunHistory = (hist) => {
      const w = hist[1];
      const core = w > 0 && hist[2] === w && hist[3] === w * 3 && hist[4] === w && hist[5] === w;
      return (core && hist[0] >= w * 4 && hist[6] >= w ? 1 : 0)
        + (core && hist[6] >= w * 4 && hist[0] >= w ? 1 : 0);
    };

    const addRunAndCount = (runLen, hist) => {
      hist.pop();
      hist.unshift(runLen);
      return countRunHistory(hist);
    };

    // Adjacent same-color modules in row & col + N3
    for (let y = 0; y < size; y++) {
      let runColor = false;
      let runX = 0;
      const hist = [0, 0, 0, 0, 0, 0, 0];
      for (let x = 0; x < size; x++) {
        if (modules[y][x] === runColor) {
          runX++;
          if (runX === 5) penalty += PENALTY_N1;
          else if (runX > 5) penalty++;
        } else {
          penalty += PENALTY_N3 * addRunAndCount(runX, hist);
          runColor = modules[y][x];
          runX = 1;
        }
      }
      if (!runColor) penalty += PENALTY_N3 * addRunAndCount(runX, hist);
      else {
        addRunAndCount(runX, hist);
        penalty += PENALTY_N3 * addRunAndCount(0, hist);
      }
    }

    for (let x = 0; x < size; x++) {
      let runColor = false;
      let runY = 0;
      const hist = [0, 0, 0, 0, 0, 0, 0];
      for (let y = 0; y < size; y++) {
        if (modules[y][x] === runColor) {
          runY++;
          if (runY === 5) penalty += PENALTY_N1;
          else if (runY > 5) penalty++;
        } else {
          penalty += PENALTY_N3 * addRunAndCount(runY, hist);
          runColor = modules[y][x];
          runY = 1;
        }
      }
      if (!runColor) penalty += PENALTY_N3 * addRunAndCount(runY, hist);
      else {
        addRunAndCount(runY, hist);
        penalty += PENALTY_N3 * addRunAndCount(0, hist);
      }
    }

    // 2x2 blocks (N2)
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const c = modules[y][x];
        if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) {
          penalty += PENALTY_N2;
        }
      }
    }

    // Balance of dark vs light modules (N4)
    let dark = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (modules[y][x]) dark++;
      }
    }
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    penalty += Math.max(0, k) * PENALTY_N4;
    return penalty;
  }

  function encode(text, eccLevel = 'M') {
    const rawStr = String(text === undefined || text === null ? '' : text);
    if (!rawStr) {
      return { valid: false, version: 0, size: 0, modules: [], eccLevel: String(eccLevel || 'M').toUpperCase(), byteLength: 0, error: 'QR content cannot be empty.' };
    }
    const levelKey = String(eccLevel || 'M').toUpperCase();
    const eccIdx = ECC_LEVEL_INDEX[levelKey] !== undefined ? ECC_LEVEL_INDEX[levelKey] : 1;
    const dataBytesInput = toUtf8Bytes(rawStr);

    // Choose minimum version (1..40) that fits Byte mode payload
    let version = 0;
    for (let v = 1; v <= 40; v++) {
      const charCountBits = v <= 9 ? 8 : 16;
      const dataCapBits = getNumDataCodewords(v, eccIdx) * 8;
      const requiredBits = 4 + charCountBits + dataBytesInput.length * 8;
      if (requiredBits <= dataCapBits) {
        version = v;
        break;
      }
    }
    if (!version) {
      return { valid: false, version: 0, size: 0, modules: [], eccLevel: levelKey, byteLength: dataBytesInput.length, error: 'Content exceeds maximum QR Code capacity.' };
    }

    const dataCapacityBits = getNumDataCodewords(version, eccIdx) * 8;
    const charCountBits = version <= 9 ? 8 : 16;
    const bitBuf = [];
    appendBits(0x4, 4, bitBuf); // Byte mode
    appendBits(dataBytesInput.length, charCountBits, bitBuf);
    for (const b of dataBytesInput) appendBits(b, 8, bitBuf);

    // Terminator & padding
    appendBits(0, Math.min(4, dataCapacityBits - bitBuf.length), bitBuf);
    while (bitBuf.length % 8 !== 0) bitBuf.push(0);
    for (let padByte = 0xEC; bitBuf.length < dataCapacityBits; padByte ^= 0xEC ^ 0x11) {
      appendBits(padByte, 8, bitBuf);
    }

    const packedBytes = new Array(bitBuf.length / 8).fill(0);
    for (let i = 0; i < bitBuf.length; i++) {
      packedBytes[i >>> 3] |= bitBuf[i] << (7 - (i & 7));
    }

    const allCodewords = addEccAndInterleave(packedBytes, version, eccIdx);
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));

    const setFunctionModule = (x, y, isDark) => {
      modules[y][x] = Boolean(isDark);
      isFunction[y][x] = true;
    };

    const drawFinderPattern = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && x < size && y >= 0 && y < size) {
            setFunctionModule(x, y, dist !== 2 && dist !== 4);
          }
        }
      }
    };

    const drawAlignmentPattern = (cx, cy) => {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunctionModule(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    };

    const drawFormatBits = (mask) => {
      const data = (ECC_FORMAT_BITS[levelKey] << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((data << 10) | rem) ^ 0x5412;

      for (let i = 0; i <= 5; i++) setFunctionModule(8, i, ((bits >>> i) & 1) !== 0);
      setFunctionModule(8, 7, ((bits >>> 6) & 1) !== 0);
      setFunctionModule(8, 8, ((bits >>> 7) & 1) !== 0);
      setFunctionModule(7, 8, ((bits >>> 8) & 1) !== 0);
      for (let i = 9; i < 15; i++) setFunctionModule(14 - i, 8, ((bits >>> i) & 1) !== 0);

      for (let i = 0; i < 8; i++) setFunctionModule(size - 1 - i, 8, ((bits >>> i) & 1) !== 0);
      for (let i = 8; i < 15; i++) setFunctionModule(8, size - 15 + i, ((bits >>> i) & 1) !== 0);
      setFunctionModule(8, size - 8, true);
    };

    const drawVersionBits = () => {
      if (version < 7) return;
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = ((bits >>> i) & 1) !== 0;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunctionModule(a, b, bit);
        setFunctionModule(b, a, bit);
      }
    };

    // Timing patterns
    for (let i = 0; i < size; i++) {
      setFunctionModule(6, i, i % 2 === 0);
      setFunctionModule(i, 6, i % 2 === 0);
    }

    // Finder patterns
    drawFinderPattern(3, 3);
    drawFinderPattern(size - 4, 3);
    drawFinderPattern(3, size - 4);

    // Alignment patterns
    const alignPos = getAlignmentPatternPositions(version);
    const numAlign = alignPos.length;
    for (let i = 0; i < numAlign; i++) {
      for (let j = 0; j < numAlign; j++) {
        if (!((i === 0 && j === 0) || (i === 0 && j === numAlign - 1) || (i === numAlign - 1 && j === 0))) {
          drawAlignmentPattern(alignPos[i], alignPos[j]);
        }
      }
    }

    drawFormatBits(0);
    drawVersionBits();

    // Place data codewords in zig-zag order
    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunction[y][x] && bitIdx < allCodewords.length * 8) {
            modules[y][x] = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
            bitIdx++;
          }
        }
      }
    }

    const applyMask = (mask) => {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (isFunction[y][x]) continue;
          let invert = false;
          switch (mask) {
            case 0: invert = (x + y) % 2 === 0; break;
            case 1: invert = y % 2 === 0; break;
            case 2: invert = x % 3 === 0; break;
            case 3: invert = (x + y) % 3 === 0; break;
            case 4: invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
            case 5: invert = ((x * y) % 2 + (x * y) % 3) === 0; break;
            case 6: invert = (((x * y) % 2 + (x * y) % 3) % 2) === 0; break;
            case 7: invert = ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0; break;
          }
          if (invert) modules[y][x] = !modules[y][x];
        }
      }
    };

    // Select lowest-penalty mask
    let bestMask = 0;
    let minPenalty = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m);
      drawFormatBits(m);
      const pen = getPenaltyScore(modules);
      if (pen < minPenalty) {
        minPenalty = pen;
        bestMask = m;
      }
      applyMask(m); // revert
    }

    applyMask(bestMask);
    drawFormatBits(bestMask);

    return {
      valid: true,
      version,
      size,
      modules,
      eccLevel: levelKey,
      byteLength: dataBytesInput.length,
      error: ''
    };
  }

  // CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) used by Pix EMVCo BR Code
  function crc16CcittFalse(str) {
    const bytes = toUtf8Bytes(str);
    let crc = 0xFFFF;
    for (const b of bytes) {
      crc ^= (b << 8);
      for (let i = 0; i < 8; i++) {
        if ((crc & 0x8000) !== 0) {
          crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
        } else {
          crc = (crc << 1) & 0xFFFF;
        }
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function emvField(id, value) {
    const valStr = String(value || '');
    const lenStr = String(valStr.length).padStart(2, '0');
    return `${id}${lenStr}${valStr}`;
  }

  function sanitizePixText(str, maxLen, fallback) {
    const ascii = String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 ._-]/g, '')
      .trim();
    const chosen = ascii || fallback;
    return chosen.slice(0, maxLen);
  }

  function buildTextPayload({ text = '' } = {}) {
    return String(text || '').trim();
  }

  function escapeWifiField(str) {
    return String(str || '').replace(/([\\;,:"])/g, '\\$1');
  }

  function buildWifiPayload({ ssid = '', password = '', encryption = 'WPA', hidden = false } = {}) {
    const cleanSsid = String(ssid || '').trim();
    if (!cleanSsid) return '';
    const enc = ['WPA', 'WEP', 'nopass'].includes(encryption) ? encryption : 'WPA';
    const parts = [
      `T:${enc}`,
      `S:${escapeWifiField(cleanSsid)}`
    ];
    if (enc !== 'nopass') {
      parts.push(`P:${escapeWifiField(password || '')}`);
    }
    if (hidden) {
      parts.push('H:true');
    }
    return `WIFI:${parts.join(';')};;`;
  }

  function buildPixPayload({ key = '', merchantName = '', merchantCity = '', amount = '', txid = '***', description = '' } = {}) {
    const cleanKey = String(key || '').trim();
    if (!cleanKey) return '';

    const name = sanitizePixText(merchantName, 25, 'RECEBEDOR PIX');
    const city = sanitizePixText(merchantCity, 15, 'SAO PAULO');

    let maiContent = emvField('00', 'br.gov.bcb.pix') + emvField('01', cleanKey.slice(0, 77));
    const cleanDesc = sanitizePixText(description, 40, '');
    if (cleanDesc) {
      maiContent += emvField('02', cleanDesc);
    }

    const rawTxid = String(txid || '').replace(/[^a-zA-Z0-9*]/g, '').slice(0, 25) || '***';
    const additionalData = emvField('05', rawTxid);

    let payload = '';
    payload += emvField('00', '01');
    payload += emvField('26', maiContent);
    payload += emvField('52', '0000');
    payload += emvField('53', '986');

    if (amount !== undefined && amount !== null && String(amount).trim() !== '') {
      const numeric = parseFloat(String(amount).replace(',', '.'));
      if (Number.isFinite(numeric) && numeric > 0) {
        payload += emvField('54', numeric.toFixed(2));
      }
    }

    payload += emvField('58', 'BR');
    payload += emvField('59', name);
    payload += emvField('60', city);
    payload += emvField('62', additionalData);
    payload += '6304';
    return payload + crc16CcittFalse(payload);
  }

  function buildVCardPayload({ name = '', phone = '', email = '', org = '', title = '', url = '', address = '' } = {}) {
    const cleanName = String(name || '').trim();
    if (!cleanName && !phone && !email) return '';
    const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
    if (cleanName) {
      lines.push(`FN:${cleanName}`);
      lines.push(`N:${cleanName};;;;`);
    }
    if (org && org.trim()) lines.push(`ORG:${org.trim()}`);
    if (title && title.trim()) lines.push(`TITLE:${title.trim()}`);
    if (phone && phone.trim()) lines.push(`TEL;TYPE=CELL:${phone.trim()}`);
    if (email && email.trim()) lines.push(`EMAIL:${email.trim()}`);
    if (url && url.trim()) lines.push(`URL:${url.trim()}`);
    if (address && address.trim()) lines.push(`ADR;TYPE=WORK:;;${address.trim()};;;;`);
    lines.push('END:VCARD');
    return lines.join('\n');
  }

  function buildWhatsAppPayload({ phone = '', message = '' } = {}) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const msg = String(message || '').trim();
    return msg
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/${digits}`;
  }

  function buildEmailPayload({ to = '', subject = '', body = '' } = {}) {
    const cleanTo = String(to || '').trim();
    if (!cleanTo) return '';
    const params = [];
    if (subject && subject.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
    if (body && body.trim()) params.push(`body=${encodeURIComponent(body.trim())}`);
    return params.length > 0 ? `mailto:${cleanTo}?${params.join('&')}` : `mailto:${cleanTo}`;
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function computeRenderLayout(qr, options = {}) {
    const sizePx = Math.max(120, Math.min(800, Number(options.sizePx) || 280));
    const margin = Math.max(0, Math.min(10, options.margin !== undefined ? Number(options.margin) : 4));
    const fgColor = options.fgColor || '#000000';
    const bgColor = options.bgColor || '#FFFFFF';
    const transparentBg = Boolean(options.transparentBg);
    const caption = String(options.caption || '').trim();

    const totalModules = qr.size + margin * 2;
    const modSize = Math.max(2, Math.floor(sizePx / totalModules));
    const qrDim = modSize * totalModules;
    const fontSize = Math.max(12, Math.min(20, Math.round(qrDim * 0.045)));
    const captionH = caption ? fontSize + 14 : 0;

    return {
      margin,
      modSize,
      qrDim,
      width: qrDim,
      height: qrDim + captionH,
      fontSize,
      caption,
      captionH,
      fgColor,
      bgColor,
      transparentBg
    };
  }

  function renderToCanvas(canvas, qr, options = {}) {
    if (!canvas || !qr || !qr.valid) return { width: 0, height: 0 };
    const cfg = computeRenderLayout(qr, options);
    canvas.width = cfg.width;
    canvas.height = cfg.height;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cfg.width, cfg.height);

    if (!cfg.transparentBg) {
      ctx.fillStyle = cfg.bgColor;
      ctx.fillRect(0, 0, cfg.width, cfg.height);
    }

    ctx.fillStyle = cfg.fgColor;
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.modules[y][x]) {
          ctx.fillRect(
            (x + cfg.margin) * cfg.modSize,
            (y + cfg.margin) * cfg.modSize,
            cfg.modSize,
            cfg.modSize
          );
        }
      }
    }

    if (cfg.caption) {
      ctx.font = `600 ${cfg.fontSize}px "Inter", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.caption, cfg.width / 2, cfg.qrDim + cfg.captionH / 2 - 2);
    }

    return { width: cfg.width, height: cfg.height };
  }

  function renderToSvg(qr, options = {}) {
    if (!qr || !qr.valid) return '';
    const cfg = computeRenderLayout(qr, options);
    const rects = [];
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.modules[y][x]) {
          rects.push(`<rect x="${(x + cfg.margin) * cfg.modSize}" y="${(y + cfg.margin) * cfg.modSize}" width="${cfg.modSize}" height="${cfg.modSize}" />`);
        }
      }
    }

    const bgRect = cfg.transparentBg
      ? ''
      : `<rect width="${cfg.width}" height="${cfg.height}" fill="${escapeXml(cfg.bgColor)}" />`;

    const captionEl = cfg.caption
      ? `<text x="${cfg.width / 2}" y="${cfg.qrDim + Math.round(cfg.captionH * 0.6)}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="${cfg.fontSize}" font-weight="600" fill="${escapeXml(cfg.fgColor)}">${escapeXml(cfg.caption)}</text>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${cfg.width}" height="${cfg.height}" viewBox="0 0 ${cfg.width} ${cfg.height}" shape-rendering="crispEdges">\n` +
      `  ${bgRect}\n` +
      `  <g fill="${escapeXml(cfg.fgColor)}">${rects.join('')}</g>\n` +
      `  ${captionEl}\n` +
      `</svg>`;
  }

  return {
    encode,
    crc16CcittFalse,
    buildTextPayload,
    buildWifiPayload,
    buildPixPayload,
    buildVCardPayload,
    buildWhatsAppPayload,
    buildEmailPayload,
    renderToCanvas,
    renderToSvg
  };
});
