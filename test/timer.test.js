import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timer } from '../tools/timer.js';

test('a new Timer shows 0 Minutes Left', () => {
  const view = timer.view(timer.initialState());
  assert.equal(view.minutesLeft, 0);
});
