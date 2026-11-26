// Generates the home-screen icons: the hourglass picture, centered, in the digit color on
// the background color. Uses only Node's built-in modules.
//
//   node scripts/make-icons.js                  writes every icon into icons/
//   node scripts/make-icons.js --preview <dir>  writes only a 512 px icon into <dir>, for review

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { render } from './picture.js';

const SIZES = [180, 192, 512];
const HOURGLASS = 0.46; // the hourglass's height, as a share of the icon's

const icon = (size) => render(size, size, HOURGLASS * size);

function write(dir, sizes) {
  mkdirSync(dir, { recursive: true });
  for (const size of sizes) {
    const file = join(dir, `icon-${size}.png`);
    writeFileSync(file, icon(size));
    console.log(file);
  }
}

const previewAt = process.argv.indexOf('--preview');
if (previewAt !== -1) {
  const dir = process.argv[previewAt + 1];
  if (!dir) throw new Error('--preview needs a folder to write into');
  write(dir, [512]);
} else {
  write(fileURLToPath(new URL('../icons/', import.meta.url)), SIZES);
}
