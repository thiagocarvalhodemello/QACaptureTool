// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const rootDir = path.resolve(__dirname, '..');
const dirFlag = process.argv.find((a) => a.startsWith('--dir='));
const editionFolder = dirFlag ? dirFlag.slice('--dir='.length).trim() : 'standard';
const distDir = path.join(rootDir, 'dist', editionFolder);
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = process.argv.find((a) => !a.startsWith('-') && a !== process.argv[0] && a !== process.argv[1]) || pkg.version;
const includeAll = process.argv.includes('--all');

if (!fs.existsSync(distDir)) {
  console.error(`Distribution directory not found: ${distDir}`);
  process.exit(1);
}

const candidates = fs.readdirSync(distDir)
  .filter((name) => /^QACaptureTool-.*-x64\.exe$/i.test(name))
  .filter((name) => includeAll || name.includes(`-${version}-`))
  .sort();

if (candidates.length === 0) {
  console.error(`No matching x64 .exe artifacts found in ${distDir} for version ${version}.`);
  process.exit(1);
}

const sumFilename = editionFolder === 'corporate' ? 'SHA256SUMS-Corporate.txt' : 'SHA256SUMS.txt';
const lines = [];
console.log(`Generating SHA-256 checksums for QACaptureTool (${editionFolder}) v${version}:`);
for (const fileName of candidates) {
  const fullPath = path.join(distDir, fileName);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
  lines.push(`${hash}  ${fileName}`);
  console.log(`  ${hash}  ${fileName}`);
}

const outPath = path.join(distDir, sumFilename);
fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`✓ Written: ${outPath}`);
