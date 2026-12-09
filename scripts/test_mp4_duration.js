const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('--- TESTING BANDICAM-RULE MP4/WEBM DURATION FIXES ---');

// Load recorder source text and test fixMp4Duration
const recorderSrc = fs.readFileSync(path.join(__dirname, '../src/renderer/js/recorder.js'), 'utf8');

// Extract fixMp4Duration function definition
const match = recorderSrc.match(/function fixMp4Duration[\s\S]*?\n\}/);
assert.ok(match, 'fixMp4Duration function must be defined in recorder.js');

const fnStr = match[0];
const fixMp4Duration = new Function('arrayBuffer', 'durationMs', `${fnStr}; return fixMp4Duration(arrayBuffer, durationMs);`);

function buildSyntheticMp4Buffer() {
  const mvhd = Buffer.alloc(108);
  mvhd.writeUInt32BE(108, 0);
  mvhd.write('mvhd', 4, 'ascii');
  mvhd.writeUInt32BE(1000, 8 + 12);
  mvhd.writeUInt32BE(1000, 8 + 16);

  const mdhd = Buffer.alloc(32);
  mdhd.writeUInt32BE(32, 0);
  mdhd.write('mdhd', 4, 'ascii');
  mdhd.writeUInt32BE(30000, 8 + 12);
  mdhd.writeUInt32BE(30000, 8 + 16);

  const mdiaHeader = Buffer.alloc(8);
  mdiaHeader.writeUInt32BE(8 + mdhd.length, 0);
  mdiaHeader.write('mdia', 4, 'ascii');
  const mdia = Buffer.concat([mdiaHeader, mdhd]);

  const trakHeader = Buffer.alloc(8);
  trakHeader.writeUInt32BE(8 + mdia.length, 0);
  trakHeader.write('trak', 4, 'ascii');
  const trak = Buffer.concat([trakHeader, mdia]);

  const moovHeader = Buffer.alloc(8);
  moovHeader.writeUInt32BE(8 + mvhd.length + trak.length, 0);
  moovHeader.write('moov', 4, 'ascii');

  return Buffer.concat([moovHeader, mvhd, trak]);
}

// Test with real MP4 sample when present locally, otherwise synthetic ISO-BMFF container
const samplePath = path.join(__dirname, '../QACaptureTool_2026-11-11_00-11-24.mp4');
const sampleBuf = fs.existsSync(samplePath) ? fs.readFileSync(samplePath) : buildSyntheticMp4Buffer();
const ab = sampleBuf.buffer.slice(sampleBuf.byteOffset, sampleBuf.byteOffset + sampleBuf.byteLength);

const targetDurationMs = 64428;
const patchedAb = fixMp4Duration(ab, targetDurationMs);

const view = new DataView(patchedAb);
let p = 0;
let mvhdDur = null, mvhdTs = null, mdhdDur = null, mdhdTs = null;

function scan(start, end) {
  let offset = start;
  while (offset + 8 <= end) {
    let size = view.getUint32(offset);
    const type = String.fromCharCode(view.getUint8(offset + 4), view.getUint8(offset + 5), view.getUint8(offset + 6), view.getUint8(offset + 7));
    let hSize = 8;
    if (size === 1) {
      size = Number(view.getBigUint64(offset + 8));
      hSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < hSize) break;

    if (type === 'mvhd') {
      const v = view.getUint8(offset + hSize);
      mvhdTs = view.getUint32(offset + hSize + (v === 0 ? 12 : 20));
      mvhdDur = v === 0 ? view.getUint32(offset + hSize + 16) : Number(view.getBigUint64(offset + hSize + 24));
    }
    if (type === 'mdhd') {
      const v = view.getUint8(offset + hSize);
      mdhdTs = view.getUint32(offset + hSize + (v === 0 ? 12 : 20));
      mdhdDur = v === 0 ? view.getUint32(offset + hSize + 16) : Number(view.getBigUint64(offset + hSize + 24));
    }

    if (['moov', 'trak', 'mdia'].includes(type)) {
      scan(offset + hSize, offset + size);
    }
    offset += size;
  }
}

scan(0, patchedAb.byteLength);

console.log(`mvhd: timescale=${mvhdTs}, duration=${mvhdDur} -> ${(mvhdDur/mvhdTs).toFixed(3)}s`);
console.log(`mdhd: timescale=${mdhdTs}, duration=${mdhdDur} -> ${(mdhdDur/mdhdTs).toFixed(3)}s`);

assert.strictEqual(mvhdDur, 64428, 'mvhd duration should equal 64428ms');
assert.strictEqual(mdhdDur, 1932840, 'mdhd duration should equal 64428 * 30000 / 1000 = 1932840');
assert.strictEqual((mvhdDur/mvhdTs).toFixed(3), (mdhdDur/mdhdTs).toFixed(3), 'mvhd and mdhd durations in seconds must match exactly');

console.log('✓ MP4 Bandicam Duration Rule PASSED! Movie and Media Track durations match perfectly.');
