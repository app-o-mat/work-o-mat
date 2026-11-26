// Checks the deployable folder as it sits on disk: the files the home screen and the
// offline cache rely on have to agree with each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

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
