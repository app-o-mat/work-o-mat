import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footerText } from '../footer.js';

test('the Footer shows the version the service worker reports, as v and the number', () => {
  assert.equal(footerText({ version: 34 }), 'v34');
});

test('on a development host the Footer shows dev in place of the version', () => {
  assert.equal(footerText({ version: 'dev' }), 'dev');
});

test('on the very first visit, before any service worker serves the page, the Footer is empty', () => {
  assert.equal(footerText({ version: undefined }), '');
});
