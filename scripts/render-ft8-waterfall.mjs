#!/usr/bin/env node
/**
 * Renders the homepage waterfall (docs/public/home/ft8-waterfall.webp) from a real
 * FT8 receive recording. The image is committed, like the vendored globe, so the
 * build never needs the recording.
 *
 *   npm i --no-save sharp
 *   node scripts/render-ft8-waterfall.mjs [recording.wav] [report.json]
 *
 * Defaults to the talk deck's SunSDR recording on 14.074 MHz:
 * ../tx-5dr-presentation/demo/rx-recording.wav (12 kHz mono 16-bit, cut on a slot
 * boundary) and its rx-recording.json, which lists decodes per slot.
 *
 * The busiest run of SLOTS consecutive slots (starting on an even slot, so the loop
 * keeps the even/odd rhythm) becomes one image: 80 ms per row, 5.86 Hz per column,
 * newest row first. Each row is measured against its own noise floor, which removes
 * the bright bands the receiver's AGC leaves in the gaps between slots. Colours
 * follow the deck's waterfall palette. FeatureBand.vue holds the matching geometry.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const deckDemo = path.join(siteRoot, '..', 'tx-5dr-presentation', 'demo');
const wavPath = process.argv[2] || path.join(deckDemo, 'rx-recording.wav');
const reportPath = process.argv[3] || path.join(deckDemo, 'rx-recording.json');
const outPath = path.join(siteRoot, 'docs', 'public', 'home', 'ft8-waterfall.webp');

let sharp;
try {
  ({ default: sharp } = await import('sharp'));
} catch {
  console.error('sharp is needed to write WebP: run `npm i --no-save sharp` first.');
  process.exit(1);
}

const SLOTS = 8;
const SR = 12_000;
const N = 2048;
const HOP = 960;
const BIN_HZ = SR / N;
const MIN_HZ = 200;
const MAX_HZ = 2900;
const PALETTE = [
  [0, [4, 6, 12]],
  [0.16, [7, 14, 34]],
  [0.32, [12, 40, 110]],
  [0.5, [24, 96, 214]],
  [0.66, [60, 190, 255]],
  [0.82, [255, 226, 122]],
  [1, [255, 255, 255]],
];

const wav = readFileSync(wavPath);
if (wav.readUInt32LE(24) !== SR || wav.readUInt16LE(22) !== 1 || wav.readUInt16LE(34) !== 16) {
  throw new Error('expected a 12 kHz mono 16-bit WAV');
}
const pcm = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) >> 1);
const report = JSON.parse(readFileSync(reportPath, 'utf8'));

let first = 0;
let decodes = -1;
for (let slot = 0; slot + SLOTS <= report.slots; slot += 2) {
  const sum = report.decodesPerSlot.slice(slot, slot + SLOTS).reduce((a, b) => a + b, 0);
  if (sum > decodes) {
    decodes = sum;
    first = slot;
  }
}

const b0 = Math.round(MIN_HZ / BIN_HZ);
const bins = Math.round(MAX_HZ / BIN_HZ) - b0;
const rows = (SLOTS * 15 * SR) / HOP;
const start = first * 15 * SR;

// radix-2 FFT with a Hann window
const re = new Float64Array(N);
const im = new Float64Array(N);
const window = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
const reversed = new Uint32Array(N);
for (let i = 0; i < N; i += 1) {
  let r = 0;
  for (let bit = 1, x = i; bit < N; bit <<= 1, x >>= 1) r = (r << 1) | (x & 1);
  reversed[i] = r;
}
function fft() {
  for (let i = 0; i < N; i += 1) {
    const j = reversed[i];
    if (j > i) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1;
    const step = (-2 * Math.PI) / size;
    for (let i = 0; i < N; i += size) {
      for (let j = 0; j < half; j += 1) {
        const c = Math.cos(step * j);
        const s = Math.sin(step * j);
        const k = i + j + half;
        const tr = re[k] * c - im[k] * s;
        const ti = re[k] * s + im[k] * c;
        re[k] = re[i + j] - tr;
        im[k] = im[i + j] - ti;
        re[i + j] += tr;
        im[i + j] += ti;
      }
    }
  }
}

const levels = new Float32Array(rows * bins);
for (let row = 0; row < rows; row += 1) {
  const offset = start + row * HOP - N / 2;
  for (let i = 0; i < N; i += 1) {
    const at = offset + i;
    re[i] = (at >= 0 && at < pcm.length ? pcm[at] : 0) * window[i];
    im[i] = 0;
  }
  fft();
  const line = levels.subarray(row * bins, (row + 1) * bins);
  for (let b = 0; b < bins; b += 1) {
    const k = b0 + b;
    line[b] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-9);
  }
  const floor = Float32Array.from(line).sort()[bins >> 1];
  for (let b = 0; b < bins; b += 1) line[b] -= floor;
}

const sorted = Float32Array.from(levels).sort();
const lo = sorted[sorted.length >> 1] - 4;
const hi = sorted[Math.floor(sorted.length * 0.9995)];

function colour(v) {
  let k = 0;
  while (k < PALETTE.length - 2 && v > PALETTE[k + 1][0]) k += 1;
  const [v0, c0] = PALETTE[k];
  const [v1, c1] = PALETTE[k + 1];
  const t = Math.min(1, Math.max(0, (v - v0) / (v1 - v0)));
  return c0.map((c, i) => c + (c1[i] - c) * t);
}

const rgb = Buffer.alloc(rows * bins * 3);
for (let row = 0; row < rows; row += 1) {
  const target = (rows - 1 - row) * bins; // newest row first
  for (let b = 0; b < bins; b += 1) {
    const v = Math.min(1, Math.max(0, (levels[row * bins + b] - lo) / (hi - lo)));
    rgb.set(colour(v ** 1.15), (target + b) * 3);
  }
}

await sharp(rgb, { raw: { width: bins, height: rows, channels: 3 } }).webp({ quality: 72 }).toFile(outPath);
console.log(`${path.relative(siteRoot, outPath)}: ${bins}×${rows}, slots ${first}–${first + SLOTS - 1} of the recording, ${decodes} decodes`);
