import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footerParts } from '../footer.js';

// What the Footer shows: every part's text, in order, dots included.
const footerText = (footer) => footerParts(footer).map(({ text }) => text).join('');
// What VoiceOver reads: the parts marked as spoken.
const footerSpoken = (footer) =>
  footerParts(footer)
    .filter(({ spoken }) => spoken)
    .map(({ text }) => text)
    .join(' ');

test('the Footer shows the version the service worker reports, as v and the number', () => {
  assert.equal(footerText({ version: 34 }), 'v34');
});

test('on a development host the Footer shows dev in place of the version', () => {
  assert.equal(footerText({ version: 'dev' }), 'dev');
});

test('on the very first visit, before any service worker serves the page, the Footer is empty', () => {
  assert.equal(footerText({ version: undefined }), '');
});

test('while the Controls are showing and Auto-Lock is Paused, the Footer says so before the version', () => {
  assert.equal(footerText({ autoLock: 'paused', controlsShown: true, version: 34 }), 'Auto-Lock paused · v34');
});

test('while the Controls are showing and Auto-Lock Paused is not asked for, the Footer says Auto-Lock is as set', () => {
  assert.equal(footerText({ autoLock: 'not-asked', controlsShown: true, version: 34 }), 'Auto-Lock as set · v34');
});

test('while the Controls are showing and iOS refused to pause Auto-Lock, the Footer says it cannot and offers Try Again', () => {
  assert.equal(footerText({ autoLock: 'refused', controlsShown: true, version: 34 }), "Can't pause Auto-Lock · Try again · v34");
});

test('while the Controls are showing on a device before iOS 18.4, the Footer says Auto-Lock cannot be paused there', () => {
  assert.equal(
    footerText({ autoLock: 'unavailable', controlsShown: true, version: 34 }),
    "Can't pause Auto-Lock before iOS 18.4 · v34",
  );
});

const SITUATIONS = ['not-asked', 'paused', 'refused', 'unavailable'];

test('with the Controls hidden, the Footer shows only the version, whatever Auto-Lock is doing', () => {
  for (const autoLock of SITUATIONS) {
    assert.equal(footerText({ autoLock, controlsShown: false, version: 34 }), 'v34', autoLock);
  }
});

test('with the Controls hidden and no version yet, the Footer is empty, whatever Auto-Lock is doing', () => {
  for (const autoLock of SITUATIONS) {
    assert.equal(footerText({ autoLock, controlsShown: false, version: undefined }), '', autoLock);
  }
});

test('with the Controls showing but no version yet, the Footer shows the status alone, with no dot', () => {
  assert.equal(footerText({ autoLock: 'paused', controlsShown: true, version: undefined }), 'Auto-Lock paused');
});

test('on a development host, the status shows before dev', () => {
  assert.equal(footerText({ autoLock: 'not-asked', controlsShown: true, version: 'dev' }), 'Auto-Lock as set · dev');
});

test('the Footer never says "wake lock", whatever it shows', () => {
  for (const autoLock of SITUATIONS) {
    for (const controlsShown of [true, false]) {
      for (const version of [34, 'dev', undefined]) {
        assert.doesNotMatch(footerText({ autoLock, controlsShown, version }), /wake ?lock/i);
      }
    }
  }
});

test('VoiceOver reads the Auto-Lock status and Try Again while the Controls are showing, without the version', () => {
  assert.equal(footerSpoken({ autoLock: 'refused', controlsShown: true, version: 34 }), "Can't pause Auto-Lock Try again");
});

test('VoiceOver reads nothing from the Footer while the Controls are hidden', () => {
  assert.equal(footerSpoken({ autoLock: 'paused', controlsShown: false }), '');
});

// The Footer's buttons, by what they do.
const footerButtons = (footer) =>
  footerParts(footer)
    .filter(({ button }) => button)
    .map(({ button }) => button);

test('after a refusal, Try Again is a button that asks again', () => {
  assert.deepEqual(footerButtons({ autoLock: 'refused', controlsShown: true, version: 34 }), ['try-again']);
});

test('Try Again appears only after a refusal, never when asking again could not help or with the Controls hidden', () => {
  for (const autoLock of ['not-asked', 'paused', 'unavailable']) {
    assert.deepEqual(footerButtons({ autoLock, controlsShown: true, version: 34 }), [], autoLock);
  }
  for (const autoLock of SITUATIONS) {
    assert.deepEqual(footerButtons({ autoLock, controlsShown: false, version: 34 }), [], autoLock);
  }
});

test('after a refusal with no version yet, Try Again ends the Footer, with no dot after it', () => {
  assert.equal(footerText({ autoLock: 'refused', controlsShown: true, version: undefined }), "Can't pause Auto-Lock · Try again");
});
