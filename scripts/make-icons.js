// Generates the home-screen icons and the Launch Screens from the hourglass picture, in the
// digit color on the background color, and writes the Launch Screen links into the page.
// Uses only Node's built-in modules.
//
//   node scripts/make-icons.js                  writes every icon and Launch Screen
//   node scripts/make-icons.js --preview <dir>  writes only a 512 px icon into <dir>, for review

import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { render } from './picture.js';
import { DEVICES } from './devices.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const ICON_SIZES = [180, 192, 512];
const ICON_HOURGLASS = 0.46; // the hourglass's height, as a share of the icon's
// On a Launch Screen the hourglass is as tall as the Timer's digits: 60% of the shorter side.
const LAUNCH_HOURGLASS = 0.6;

function writeIcons(dir, sizes) {
  mkdirSync(dir, { recursive: true });
  for (const size of sizes) {
    const file = join(dir, `icon-${size}.png`);
    writeFileSync(file, render(size, size, ICON_HOURGLASS * size));
    console.log(file);
  }
}

// One Launch Screen per device and orientation, and the page links that pick them.
function writeLaunchScreens() {
  const dir = join(ROOT, 'launch');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir);
  const links = [];
  for (const { width, height, ratio } of DEVICES) {
    for (const orientation of ['portrait', 'landscape']) {
      const [w, h] = orientation === 'portrait' ? [width * ratio, height * ratio] : [height * ratio, width * ratio];
      const href = `launch/launch-${w}x${h}.png`;
      writeFileSync(join(ROOT, href), render(w, h, LAUNCH_HOURGLASS * Math.min(w, h)));
      console.log(href);
      const media =
        `(device-width: ${width}px) and (device-height: ${height}px) and ` +
        `(-webkit-device-pixel-ratio: ${ratio}) and (orientation: ${orientation})`;
      links.push(`  <link rel="apple-touch-startup-image" media="${media}" href="${href}">`);
    }
  }

  const pagePath = join(ROOT, 'index.html');
  const page = readFileSync(pagePath, 'utf8');
  const block = /( *<!-- Launch Screens: written by scripts\/make-icons\.js -->\n)[\s\S]*?( *<!-- \/Launch Screens -->)/;
  if (!block.test(page)) throw new Error('index.html is missing the Launch Screens markers');
  writeFileSync(pagePath, page.replace(block, (_, open, close) => `${open}${links.join('\n')}\n${close}`));
  console.log('index.html');
}

const previewAt = process.argv.indexOf('--preview');
if (previewAt !== -1) {
  const dir = process.argv[previewAt + 1];
  if (!dir) throw new Error('--preview needs a folder to write into');
  writeIcons(dir, [512]);
} else {
  writeIcons(join(ROOT, 'icons'), ICON_SIZES);
  writeLaunchScreens();
}
