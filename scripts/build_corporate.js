// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const editionPath = path.join(rootDir, 'src', 'main', 'edition.json');
const isDirOnly = process.argv.includes('--dir');

function runChecked(cmd, args) {
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}

try {
  console.log('--- BUILDING QACAPTURETOOL CORPORATE SI EDITION ---');
  fs.writeFileSync(editionPath, JSON.stringify({ edition: 'corporate' }, null, 2) + '\n', 'utf8');

  const builderArgs = isDirOnly
    ? ['electron-builder', '--dir', '--config', 'electron-builder.corporate.json']
    : ['electron-builder', '--win', 'nsis', '--x64', '--publish', 'never', '--config', 'electron-builder.corporate.json'];

  runChecked('npx', builderArgs);

  if (!isDirOnly) {
    const outDir = path.join(rootDir, 'dist', 'corporate');
    if (fs.existsSync(outDir)) {
      const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
      const setupFiles = fs.readdirSync(outDir)
        .filter((f) => /^QACaptureTool-Corporate-Setup-.*-x64\.exe$/i.test(f) && f.includes(`-${pkg.version}-`))
        .sort();

      if (setupFiles.length > 0) {
        const lines = setupFiles.map((fileName) => {
          const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(outDir, fileName))).digest('hex');
          return `${hash}  ${fileName}`;
        });
        const sumPath = path.join(outDir, 'SHA256SUMS-Corporate.txt');
        fs.writeFileSync(sumPath, `${lines.join('\n')}\n`, 'utf8');
        console.log(`✓ Written corporate checksums: ${sumPath}`);
      }
    }
  }
} finally {
  // Always restore src/main/edition.json to standard after corporate build
  fs.writeFileSync(editionPath, '{\n  "edition": "standard"\n}\n', 'utf8');
  console.log('✓ Restored src/main/edition.json to standard edition.');
}
