// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BarcodeGenerator = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORMATS = [
    { id: 'EAN13', label: 'EAN-13 (Varejo / Produtos)', sample: '7891000315507', maxLen: 13 },
    { id: 'ISBN13', label: 'ISBN-13 (Livros)', sample: '9788533302273', maxLen: 17 },
    { id: 'EAN8', label: 'EAN-8 (Embalagens Pequenas)', sample: '96385074', maxLen: 8 },
    { id: 'UPCA', label: 'UPC-A (EUA / Canadá)', sample: '036000291452', maxLen: 12 },
    { id: 'CODE128', label: 'Code 128 (Logística / Alfanumérico)', sample: 'QA-2026-PASS', maxLen: 64 },
    { id: 'CODE39', label: 'Code 39 (Inventário / Industrial)', sample: 'BUG-4092-OK', maxLen: 48 },
    { id: 'ITF14', label: 'ITF-14 / DUN-14 (Caixas)', sample: '17891000315504', maxLen: 14 },
    { id: 'ITF', label: 'ITF / Interleaved 2 of 5', sample: '1234567890', maxLen: 40 },
    { id: 'CODABAR', label: 'Codabar (Bibliotecas / Bancos de Sangue)', sample: 'A40156B', maxLen: 32 },
    { id: 'MSI', label: 'MSI Plessey (Prateleiras)', sample: '12345674', maxLen: 32 }
  ];

  const EAN_L = [
    '0001101', '0011001', '0010011', '0111101', '0100011',
    '0110001', '0101111', '0111011', '0110111', '0001011'
  ];
  const EAN_G = [
    '0100111', '0110011', '0011011', '0100001', '0011101',
    '0111001', '0000101', '0010001', '0001001', '0010111'
  ];
  const EAN_R = [
    '1110010', '1100110', '1101100', '1000010', '1011100',
    '1001110', '1010000', '1000100', '1001000', '1110100'
  ];
  const EAN13_PARITY = [
    'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
    'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'
  ];

  // ISO/IEC 15417 Code 128 patterns (indices 0..106)
  const CODE128_PATTERNS = [
    '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
    '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
    '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
    '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
    '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
    '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
    '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
    '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
    '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
    '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
    '114131', '311141', '411131', '211412', '211214', '211232', '2331112'
  ];

  // Code 39 9-module patterns ('0' = narrow, '1' = wide; alternating bar/space starting with bar)
  const CODE39_MAP = {
    '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000',
    '4': '000110001', '5': '100110000', '6': '001110000', '7': '000100101',
    '8': '100100100', '9': '001100100', 'A': '100001001', 'B': '001001001',
    'C': '101001000', 'D': '000011001', 'E': '100011000', 'F': '001011000',
    'G': '000001101', 'H': '100001100', 'I': '001001100', 'J': '000011100',
    'K': '100000011', 'L': '001000011', 'M': '101000010', 'N': '000010011',
    'O': '100010010', 'P': '001010010', 'Q': '000000111', 'R': '100000110',
    'S': '001000110', 'T': '000010110', 'U': '110000001', 'V': '011000001',
    'W': '111000000', 'X': '010010001', 'Y': '110010000', 'Z': '011010000',
    '-': '010000101', '.': '110000100', ' ': '011000100', '$': '010101000',
    '/': '010100010', '+': '010001010', '%': '000101010', '*': '010010100'
  };

  const ITF_PATTERNS = [
    '00110', '10001', '01001', '11000', '00101',
    '10100', '01100', '00011', '10010', '01010'
  ];

  // Codabar 7-element narrow/wide definitions ('0'=narrow, '1'=wide; alternating bar/space)
  const CODABAR_MAP = {
    '0': '0000011', '1': '0000110', '2': '0001001', '3': '1100000',
    '4': '0010010', '5': '1000010', '6': '0100001', '7': '0100100',
    '8': '0110000', '9': '1001000', '-': '0001100', '$': '0011000',
    ':': '1000101', '/': '1010001', '.': '1010100', '+': '0010101',
    'A': '0011010', 'B': '0101001', 'C': '0001011', 'D': '0001110'
  };

  function weightsToBits(pattern) {
    let bits = '';
    for (let i = 0; i < pattern.length; i++) {
      const count = parseInt(pattern[i], 10);
      bits += (i % 2 === 0 ? '1' : '0').repeat(count);
    }
    return bits;
  }

  function nwToBits(pattern, wideRatio = 3) {
    let bits = '';
    for (let i = 0; i < pattern.length; i++) {
      const count = pattern[i] === '1' ? wideRatio : 1;
      bits += (i % 2 === 0 ? '1' : '0').repeat(count);
    }
    return bits;
  }

  function computeMod10CheckDigit(digits, oddWeightFirst = false) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      const d = digits.charCodeAt(i) - 48;
      const weight = oddWeightFirst
        ? (i % 2 === 0 ? 3 : 1)
        : (i % 2 === 0 ? 1 : 3);
      sum += d * weight;
    }
    return String((10 - (sum % 10)) % 10);
  }

  function computeLuhnCheckDigit(digits) {
    let sum = 0;
    let dbl = true;
    for (let i = digits.length - 1; i >= 0; i--) {
      let val = digits.charCodeAt(i) - 48;
      if (dbl) {
        val *= 2;
        if (val > 9) val -= 9;
      }
      sum += val;
      dbl = !dbl;
    }
    return String((10 - (sum % 10)) % 10);
  }

  function computeCheckDigit(format, digits) {
    const clean = String(digits || '').replace(/\D/g, '');
    switch (String(format || '').toUpperCase()) {
      case 'EAN13':
      case 'ISBN13':
        if (clean.length < 12) return '';
        return computeMod10CheckDigit(clean.slice(0, 12), false);
      case 'EAN8':
        if (clean.length < 7) return '';
        return computeMod10CheckDigit(clean.slice(0, 7), true);
      case 'UPCA':
        if (clean.length < 11) return '';
        return computeMod10CheckDigit(clean.slice(0, 11), true);
      case 'ITF14':
        if (clean.length < 13) return '';
        return computeMod10CheckDigit(clean.slice(0, 13), true);
      case 'MSI':
        if (clean.length < 1) return '';
        return computeLuhnCheckDigit(clean);
      default:
        return '';
    }
  }

  function encodeEan13Bits(code13) {
    const first = code13.charCodeAt(0) - 48;
    const parity = EAN13_PARITY[first];
    let bits = '101';
    for (let i = 1; i <= 6; i++) {
      const d = code13.charCodeAt(i) - 48;
      bits += parity[i - 1] === 'G' ? EAN_G[d] : EAN_L[d];
    }
    bits += '01010';
    for (let i = 7; i <= 12; i++) {
      const d = code13.charCodeAt(i) - 48;
      bits += EAN_R[d];
    }
    bits += '101';
    return bits;
  }

  function encodeEan8Bits(code8) {
    let bits = '101';
    for (let i = 0; i < 4; i++) {
      bits += EAN_L[code8.charCodeAt(i) - 48];
    }
    bits += '01010';
    for (let i = 4; i < 8; i++) {
      bits += EAN_R[code8.charCodeAt(i) - 48];
    }
    bits += '101';
    return bits;
  }

  function encodeUpcaBits(code12) {
    let bits = '101';
    for (let i = 0; i < 6; i++) {
      bits += EAN_L[code12.charCodeAt(i) - 48];
    }
    bits += '01010';
    for (let i = 6; i < 12; i++) {
      bits += EAN_R[code12.charCodeAt(i) - 48];
    }
    bits += '101';
    return bits;
  }

  function encodeCode128Bits(text) {
    if (!text) return { error: 'Enter text or numbers to encode in Code 128.' };
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c < 32 || c > 126) {
        return { error: `Unsupported character '${text[i]}' for Code 128B (ASCII 32–126 only).` };
      }
    }
    const START_B = 104;
    const STOP = 106;
    const codes = [START_B];
    let checksum = START_B;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i) - 32;
      codes.push(code);
      checksum += code * (i + 1);
    }
    codes.push(checksum % 103);
    codes.push(STOP);
    const bits = codes.map(idx => weightsToBits(CODE128_PATTERNS[idx])).join('');
    return { bits };
  }

  function encodeCode39Bits(raw) {
    const upper = raw.toUpperCase();
    if (!upper) return { error: 'Enter alphanumeric text for Code 39.' };
    const clean = upper.replace(/^\*+|\*+$/g, '');
    if (!clean) return { error: 'Enter alphanumeric text for Code 39.' };
    for (let i = 0; i < clean.length; i++) {
      if (!CODE39_MAP[clean[i]] || clean[i] === '*') {
        return { error: `Unsupported character '${clean[i]}' for Code 39 (allowed: 0-9, A-Z, - . $ / + % space).` };
      }
    }
    const seq = `*${clean}*`;
    const bits = seq.split('').map(ch => nwToBits(CODE39_MAP[ch], 3)).join('0');
    return { bits, normalized: clean };
  }

  function encodeItfBits(digits) {
    let seq = digits;
    if (seq.length % 2 !== 0) seq = '0' + seq;
    let bits = '1010';
    for (let i = 0; i < seq.length; i += 2) {
      const a = ITF_PATTERNS[seq.charCodeAt(i) - 48];
      const b = ITF_PATTERNS[seq.charCodeAt(i + 1) - 48];
      for (let j = 0; j < 5; j++) {
        bits += a[j] === '1' ? '111' : '1';
        bits += b[j] === '1' ? '000' : '0';
      }
    }
    bits += '11101';
    return { bits, normalized: seq };
  }

  function encodeCodabarBits(raw) {
    let clean = raw.toUpperCase().trim();
    if (!clean) return { error: 'Enter digits or symbols (0-9 - $ : / . +) for Codabar.' };
    if (!/^[A-D]/.test(clean)) clean = 'A' + clean;
    if (!/[A-D]$/.test(clean) || clean.length < 2) clean = clean + 'A';
    for (let i = 0; i < clean.length; i++) {
      if (!CODABAR_MAP[clean[i]]) {
        return { error: `Unsupported character '${clean[i]}' for Codabar.` };
      }
      if (i > 0 && i < clean.length - 1 && /[A-D]/.test(clean[i])) {
        return { error: 'Start/stop characters (A-D) can only appear at the beginning or end.' };
      }
    }
    const bits = clean.split('').map(ch => nwToBits(CODABAR_MAP[ch], 3)).join('0');
    return { bits, normalized: clean };
  }

  function encodeMsiBits(digits) {
    if (!digits) return { error: 'Enter numeric digits for MSI Plessey.' };
    const check = computeLuhnCheckDigit(digits);
    const full = digits + check;
    let bits = '110';
    for (let i = 0; i < full.length; i++) {
      const val = full.charCodeAt(i) - 48;
      for (let bit = 3; bit >= 0; bit--) {
        bits += ((val >> bit) & 1) ? '110' : '100';
      }
    }
    bits += '1001';
    return { bits, normalized: full, checkDigit: check };
  }

  function encode(format, rawValue) {
    const fmt = String(format || 'CODE128').toUpperCase();
    const raw = String(rawValue === undefined || rawValue === null ? '' : rawValue).trim();

    if (!raw) {
      return { valid: false, format: fmt, bits: '', displayValue: '', normalizedValue: '', checkDigit: '', error: 'Value cannot be empty.' };
    }

    if (fmt === 'EAN13') {
      const digits = raw.replace(/\D/g, '');
      if (digits.length !== 12 && digits.length !== 13) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: digits, checkDigit: '', error: 'EAN-13 requires 12 digits (auto check digit) or 13 digits.' };
      }
      const check = computeMod10CheckDigit(digits.slice(0, 12), false);
      if (digits.length === 13 && digits[12] !== check) {
        return { valid: false, format: fmt, bits: '', displayValue: digits, normalizedValue: digits, checkDigit: check, error: `Invalid EAN-13 check digit (expected '${check}', got '${digits[12]}').` };
      }
      const full = digits.slice(0, 12) + check;
      return { valid: true, format: fmt, bits: encodeEan13Bits(full), displayValue: full, normalizedValue: full, checkDigit: check, error: '' };
    }

    if (fmt === 'ISBN13') {
      const digits = raw.replace(/[-\s]/g, '');
      if (!/^\d{12,13}$/.test(digits) || (!digits.startsWith('978') && !digits.startsWith('979'))) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: digits, checkDigit: '', error: 'ISBN-13 must start with 978 or 979 and have 12 or 13 digits.' };
      }
      const check = computeMod10CheckDigit(digits.slice(0, 12), false);
      if (digits.length === 13 && digits[12] !== check) {
        return { valid: false, format: fmt, bits: '', displayValue: digits, normalizedValue: digits, checkDigit: check, error: `Invalid ISBN-13 check digit (expected '${check}', got '${digits[12]}').` };
      }
      const full = digits.slice(0, 12) + check;
      return { valid: true, format: fmt, bits: encodeEan13Bits(full), displayValue: full, normalizedValue: full, checkDigit: check, error: '' };
    }

    if (fmt === 'EAN8') {
      const digits = raw.replace(/\D/g, '');
      if (digits.length !== 7 && digits.length !== 8) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: digits, checkDigit: '', error: 'EAN-8 requires 7 digits (auto check digit) or 8 digits.' };
      }
      const check = computeMod10CheckDigit(digits.slice(0, 7), true);
      if (digits.length === 8 && digits[7] !== check) {
        return { valid: false, format: fmt, bits: '', displayValue: digits, normalizedValue: digits, checkDigit: check, error: `Invalid EAN-8 check digit (expected '${check}', got '${digits[7]}').` };
      }
      const full = digits.slice(0, 7) + check;
      return { valid: true, format: fmt, bits: encodeEan8Bits(full), displayValue: full, normalizedValue: full, checkDigit: check, error: '' };
    }

    if (fmt === 'UPCA') {
      const digits = raw.replace(/\D/g, '');
      if (digits.length !== 11 && digits.length !== 12) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: digits, checkDigit: '', error: 'UPC-A requires 11 digits (auto check digit) or 12 digits.' };
      }
      const check = computeMod10CheckDigit(digits.slice(0, 11), true);
      if (digits.length === 12 && digits[11] !== check) {
        return { valid: false, format: fmt, bits: '', displayValue: digits, normalizedValue: digits, checkDigit: check, error: `Invalid UPC-A check digit (expected '${check}', got '${digits[11]}').` };
      }
      const full = digits.slice(0, 11) + check;
      return { valid: true, format: fmt, bits: encodeUpcaBits(full), displayValue: full, normalizedValue: full, checkDigit: check, error: '' };
    }

    if (fmt === 'CODE128') {
      const res = encodeCode128Bits(raw);
      if (res.error) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: raw, checkDigit: '', error: res.error };
      }
      return { valid: true, format: fmt, bits: res.bits, displayValue: raw, normalizedValue: raw, checkDigit: '', error: '' };
    }

    if (fmt === 'CODE39') {
      const res = encodeCode39Bits(raw);
      if (res.error) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: raw, checkDigit: '', error: res.error };
      }
      return { valid: true, format: fmt, bits: res.bits, displayValue: res.normalized, normalizedValue: res.normalized, checkDigit: '', error: '' };
    }

    if (fmt === 'ITF14') {
      const digits = raw.replace(/\D/g, '');
      if (digits.length !== 13 && digits.length !== 14) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: digits, checkDigit: '', error: 'ITF-14 requires 13 digits (auto check digit) or 14 digits.' };
      }
      const check = computeMod10CheckDigit(digits.slice(0, 13), true);
      if (digits.length === 14 && digits[13] !== check) {
        return { valid: false, format: fmt, bits: '', displayValue: digits, normalizedValue: digits, checkDigit: check, error: `Invalid ITF-14 check digit (expected '${check}', got '${digits[13]}').` };
      }
      const full = digits.slice(0, 13) + check;
      const res = encodeItfBits(full);
      return { valid: true, format: fmt, bits: res.bits, displayValue: full, normalizedValue: full, checkDigit: check, error: '' };
    }

    if (fmt === 'ITF') {
      const digits = raw.replace(/\D/g, '');
      if (!digits || !/^\d+$/.test(raw.replace(/\s/g, ''))) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: digits, checkDigit: '', error: 'ITF accepts numeric digits only.' };
      }
      const res = encodeItfBits(digits);
      return { valid: true, format: fmt, bits: res.bits, displayValue: res.normalized, normalizedValue: res.normalized, checkDigit: '', error: '' };
    }

    if (fmt === 'CODABAR') {
      const res = encodeCodabarBits(raw);
      if (res.error) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: raw, checkDigit: '', error: res.error };
      }
      return { valid: true, format: fmt, bits: res.bits, displayValue: res.normalized, normalizedValue: res.normalized, checkDigit: '', error: '' };
    }

    if (fmt === 'MSI') {
      if (!/^\d+$/.test(raw)) {
        return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: raw, checkDigit: '', error: 'MSI Plessey accepts numeric digits only.' };
      }
      const res = encodeMsiBits(raw);
      return { valid: true, format: fmt, bits: res.bits, displayValue: res.normalized, normalizedValue: res.normalized, checkDigit: res.checkDigit, error: '' };
    }

    return { valid: false, format: fmt, bits: '', displayValue: raw, normalizedValue: raw, checkDigit: '', error: `Unknown barcode format: ${fmt}` };
  }

  function randomDigits(count) {
    let out = '';
    for (let i = 0; i < count; i++) {
      out += String(Math.floor(Math.random() * 10));
    }
    return out;
  }

  function generateRandomValue(format) {
    const fmt = String(format || 'EAN13').toUpperCase();
    switch (fmt) {
      case 'EAN13': {
        const body = '789' + randomDigits(9);
        return body + computeCheckDigit('EAN13', body);
      }
      case 'ISBN13': {
        const body = '978' + randomDigits(9);
        return body + computeCheckDigit('ISBN13', body);
      }
      case 'EAN8': {
        const body = '789' + randomDigits(4);
        return body + computeCheckDigit('EAN8', body);
      }
      case 'UPCA': {
        const body = '0' + randomDigits(10);
        return body + computeCheckDigit('UPCA', body);
      }
      case 'ITF14': {
        const body = '1789' + randomDigits(9);
        return body + computeCheckDigit('ITF14', body);
      }
      case 'ITF':
        return randomDigits(10);
      case 'CODE128':
        return `QA-${randomDigits(4)}-${Math.floor(10 + Math.random() * 89)}`;
      case 'CODE39':
        return `QA-${randomDigits(5)}`;
      case 'CODABAR':
        return `A${randomDigits(6)}B`;
      case 'MSI':
        return randomDigits(7);
      default:
        return `QA-${randomDigits(6)}`;
    }
  }

  function computeLayout(encoded, options = {}) {
    const barWidth = Math.max(1, Math.min(8, Number(options.barWidth) || 2));
    const barHeight = Math.max(24, Math.min(320, Number(options.barHeight) || 90));
    const quietZoneModules = Math.max(4, Number(options.quietZone) || 10);
    const showText = options.showText !== false;
    const labelText = (options.customText && String(options.customText).trim()) || encoded.displayValue || '';
    const rotation = [0, 90, 180, 270].includes(Number(options.rotation)) ? Number(options.rotation) : 0;
    const fgColor = options.fgColor || '#000000';
    const bgColor = options.bgColor || '#FFFFFF';
    const transparentBg = Boolean(options.transparentBg);

    const fontSize = Math.max(12, Math.min(22, Math.round(barWidth * 6 + 4)));
    const padX = quietZoneModules * barWidth;
    const padTop = Math.max(8, Math.round(barWidth * 4));
    const textAreaHeight = showText && labelText ? fontSize + 10 : Math.max(8, Math.round(barWidth * 4));

    const contentWidth = encoded.bits.length * barWidth;
    const baseW = contentWidth + padX * 2;
    const baseH = padTop + barHeight + textAreaHeight;

    return {
      barWidth,
      barHeight,
      padX,
      padTop,
      fontSize,
      showText,
      labelText,
      rotation,
      fgColor,
      bgColor,
      transparentBg,
      baseW,
      baseH,
      canvasW: (rotation === 90 || rotation === 270) ? baseH : baseW,
      canvasH: (rotation === 90 || rotation === 270) ? baseW : baseH
    };
  }

  function extractBarRuns(bits) {
    const runs = [];
    let i = 0;
    while (i < bits.length) {
      if (bits[i] === '1') {
        const start = i;
        while (i < bits.length && bits[i] === '1') i++;
        runs.push({ start, length: i - start });
      } else {
        i++;
      }
    }
    return runs;
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderToCanvas(canvas, encoded, options = {}) {
    if (!canvas || !encoded || !encoded.valid) return { width: 0, height: 0 };
    const cfg = computeLayout(encoded, options);
    canvas.width = cfg.canvasW;
    canvas.height = cfg.canvasH;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cfg.canvasW, cfg.canvasH);

    if (!cfg.transparentBg) {
      ctx.fillStyle = cfg.bgColor;
      ctx.fillRect(0, 0, cfg.canvasW, cfg.canvasH);
    }

    ctx.save();
    if (cfg.rotation === 90) {
      ctx.translate(cfg.baseH, 0);
      ctx.rotate(Math.PI / 2);
    } else if (cfg.rotation === 180) {
      ctx.translate(cfg.baseW, cfg.baseH);
      ctx.rotate(Math.PI);
    } else if (cfg.rotation === 270) {
      ctx.translate(0, cfg.baseW);
      ctx.rotate(-Math.PI / 2);
    }

    ctx.fillStyle = cfg.fgColor;
    const runs = extractBarRuns(encoded.bits);
    for (const run of runs) {
      ctx.fillRect(cfg.padX + run.start * cfg.barWidth, cfg.padTop, run.length * cfg.barWidth, cfg.barHeight);
    }

    if (cfg.showText && cfg.labelText) {
      ctx.font = `600 ${cfg.fontSize}px "JetBrains Mono", Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(cfg.labelText, cfg.baseW / 2, cfg.padTop + cfg.barHeight + 5);
    }

    ctx.restore();
    return { width: cfg.canvasW, height: cfg.canvasH };
  }

  function renderToSvg(encoded, options = {}) {
    if (!encoded || !encoded.valid) return '';
    const cfg = computeLayout(encoded, options);
    const runs = extractBarRuns(encoded.bits);
    const rects = runs.map(r =>
      `<rect x="${cfg.padX + r.start * cfg.barWidth}" y="${cfg.padTop}" width="${r.length * cfg.barWidth}" height="${cfg.barHeight}" />`
    ).join('');

    const textEl = (cfg.showText && cfg.labelText)
      ? `<text x="${cfg.baseW / 2}" y="${cfg.padTop + cfg.barHeight + cfg.fontSize + 2}" text-anchor="middle" font-family="Consolas, monospace" font-size="${cfg.fontSize}" font-weight="600" fill="${escapeXml(cfg.fgColor)}">${escapeXml(cfg.labelText)}</text>`
      : '';

    let transform = '';
    if (cfg.rotation === 90) transform = ` transform="translate(${cfg.baseH}, 0) rotate(90)"`;
    else if (cfg.rotation === 180) transform = ` transform="translate(${cfg.baseW}, ${cfg.baseH}) rotate(180)"`;
    else if (cfg.rotation === 270) transform = ` transform="translate(0, ${cfg.baseW}) rotate(-90)"`;

    const bgRect = cfg.transparentBg
      ? ''
      : `<rect width="${cfg.canvasW}" height="${cfg.canvasH}" fill="${escapeXml(cfg.bgColor)}" />`;

    return `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${cfg.canvasW}" height="${cfg.canvasH}" viewBox="0 0 ${cfg.canvasW} ${cfg.canvasH}" shape-rendering="crispEdges">\n` +
      `  ${bgRect}\n` +
      `  <g fill="${escapeXml(cfg.fgColor)}"${transform}>${rects}${textEl}</g>\n` +
      `</svg>`;
  }

  return {
    FORMATS,
    computeCheckDigit,
    generateRandomValue,
    encode,
    renderToCanvas,
    renderToSvg
  };
});
