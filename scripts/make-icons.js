// Generates the home-screen icons: a bold "25" in the digit color on the background color.
// Uses only Node's built-in modules. Run: node scripts/make-icons.js

import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { render } from './picture.js';

// node scripts/make-icons.js --preview <dir>: writes only a 512 px hourglass icon into <dir>,
// for review, and leaves the shipped icons alone.
const previewAt = process.argv.indexOf('--preview');
if (previewAt !== -1) {
  const dir = process.argv[previewAt + 1];
  if (!dir) throw new Error('--preview needs a folder to write into');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'icon-512.png');
  writeFileSync(file, render(512, 512, 0.46 * 512));
  console.log(file);
  process.exit(0);
}

const BACKGROUND = [0x1c, 0x23, 0x2e];
const DIGITS = [0xc8, 0xd0, 0xdb];
const SIZES = [180, 192, 512];

// Glyphs in a unit box 0.6 wide and 1 tall, y pointing down. Angles in degrees, increasing clockwise.
const STROKE = 0.17;
const deg = (d) => (d * Math.PI) / 180;
const onArc = (c, r, a) => [c[0] + r * Math.cos(deg(a)), c[1] + r * Math.sin(deg(a))];

const TWO_TAIL = onArc([0.3, 0.3], 0.22, 35);
const GLYPHS = {
  2: [
    { arc: { c: [0.3, 0.3], r: 0.22, from: -180, to: 35 } },
    { seg: [TWO_TAIL, [0.09, 0.91]] },
    { seg: [[0.09, 0.91], [0.53, 0.91]] },
  ],
  5: [
    { seg: [[0.52, 0.09], [0.13, 0.09]] },
    { seg: [[0.13, 0.09], [0.11, 0.46]] },
    { seg: [[0.11, 0.46], [0.3, 0.43]] },
    { arc: { c: [0.3, 0.665], r: 0.235, from: -90, to: 145 } },
  ],
};

function distToSegment([px, py], [[ax, ay], [bx, by]]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distToArc(p, { c, r, from, to }) {
  const angle = (Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI;
  const along = (((angle - from) % 360) + 360) % 360;
  if (along <= to - from) return Math.abs(Math.hypot(p[0] - c[0], p[1] - c[1]) - r);
  const [a, b] = [onArc(c, r, from), onArc(c, r, to)];
  return Math.min(Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(p[0] - b[0], p[1] - b[1]));
}

function distToGlyph(p, glyph) {
  return Math.min(...glyph.map((part) => (part.seg ? distToSegment(p, part.seg) : distToArc(p, part.arc))));
}

function renderIcon(size) {
  const glyphHeight = 0.42 * size;
  const gap = 0.12 * glyphHeight;
  const textWidth = 2 * 0.6 * glyphHeight + gap;
  const left = (size - textWidth) / 2;
  const top = (size - glyphHeight) / 2;
  const pixelInUnits = 1 / glyphHeight;

  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3); // leading 0 = PNG filter type "none"
    for (let x = 0; x < size; x++) {
      let coverage = 0;
      ['2', '5'].forEach((digit, i) => {
        const originX = left + i * (0.6 * glyphHeight + gap);
        const p = [(x + 0.5 - originX) / glyphHeight, (y + 0.5 - top) / glyphHeight];
        const d = distToGlyph(p, GLYPHS[digit]) - STROKE / 2;
        coverage = Math.max(coverage, Math.max(0, Math.min(1, 0.5 - d / pixelInUnits)));
      });
      for (let ch = 0; ch < 3; ch++) {
        row[1 + x * 3 + ch] = Math.round(BACKGROUND[ch] + (DIGITS[ch] - BACKGROUND[ch]) * coverage);
      }
    }
    rows.push(row);
  }
  return encodePng(size, Buffer.concat(rows));
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, raw) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // color type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const ICONS = new URL('../icons/', import.meta.url);
mkdirSync(ICONS, { recursive: true });
for (const size of SIZES) {
  writeFileSync(new URL(`icon-${size}.png`, ICONS), renderIcon(size));
  console.log(`icons/icon-${size}.png`);
}
