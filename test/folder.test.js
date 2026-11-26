// Checks the deployable folder as it sits on disk: the files the home screen and the
// offline cache rely on have to agree with each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DEVICES } from '../scripts/devices.js';

const ROOT = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');

const manifest = JSON.parse(read('manifest.webmanifest'));
const page = read('index.html');

// The paths in the service worker's FILES list, as written there.
function cachedFiles() {
  const list = read('sw.js').match(/const FILES = \[([\s\S]*?)\];/);
  assert.ok(list, 'sw.js has a FILES list');
  return [...list[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

// A PNG's width and height, read from its IHDR header.
function pngSize(path) {
  const bytes = readFileSync(new URL(path, ROOT));
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('every home-screen icon exists at the size it is declared at', () => {
  for (const icon of manifest.icons) {
    const [width, height] = icon.sizes.split('x').map(Number);
    assert.deepEqual(pngSize(icon.src), { width, height }, icon.src);
  }
  const touchIcon = page.match(/<link rel="apple-touch-icon" href="([^"]+)">/);
  assert.ok(touchIcon, 'the page has an apple-touch-icon');
  assert.deepEqual(pngSize(touchIcon[1]), { width: 180, height: 180 }, touchIcon[1]);
});

// The Launch Screen links in the page, with their media queries taken apart.
function launchScreens() {
  return [...page.matchAll(/<link rel="apple-touch-startup-image" media="([^"]+)" href="([^"]+)">/g)].map(
    ([, media, href]) => {
      const number = (feature) => Number(media.match(new RegExp(`\\(${feature}: ([\\d.]+)(px)?\\)`))?.[1]);
      return {
        href,
        width: number('device-width'),
        height: number('device-height'),
        ratio: number('-webkit-device-pixel-ratio'),
        orientation: media.match(/\(orientation: (portrait|landscape)\)/)?.[1],
      };
    },
  );
}

test('every Launch Screen fits its screen exactly', () => {
  const screens = launchScreens();
  assert.ok(screens.length > 0, 'the page has Launch Screens');
  for (const { href, width, height, ratio, orientation } of screens) {
    // device-width and device-height are the portrait size in points, in both orientations.
    const portrait = { width: width * ratio, height: height * ratio };
    const expected = orientation === 'portrait' ? portrait : { width: portrait.height, height: portrait.width };
    assert.ok(existsSync(new URL(href, ROOT)), `${href} exists`);
    assert.deepEqual(pngSize(href), expected, href);
  }
});

test('every current iPhone and iPad screen has a Launch Screen in both orientations', () => {
  const seen = launchScreens().map((s) => `${s.width}x${s.height}@${s.ratio} ${s.orientation}`);
  const wanted = DEVICES.flatMap(({ width, height, ratio }) =>
    ['portrait', 'landscape'].map((orientation) => `${width}x${height}@${ratio} ${orientation}`),
  );
  assert.deepEqual([...seen].sort(), [...wanted].sort());
});

test('the offline cache leaves out the Launch Screens', () => {
  const cached = cachedFiles();
  for (const { href } of launchScreens()) assert.ok(!cached.includes(href), `${href} is not cached`);
});

test('the home screen shows the name Work-o-Mat', () => {
  assert.equal(manifest.name, 'Work-o-Mat');
  assert.equal(manifest.short_name, 'Work-o-Mat');
  assert.match(page, /<meta name="apple-mobile-web-app-title" content="Work-o-Mat">/);
});

test('every file the offline cache lists exists', () => {
  for (const path of cachedFiles()) {
    const file = path === './' ? 'index.html' : path;
    assert.ok(existsSync(new URL(file, ROOT)), `${path} exists`);
  }
});
