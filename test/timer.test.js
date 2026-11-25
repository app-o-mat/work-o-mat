import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timer } from '../tools/timer.js';

const IPAD = 820; // shorter side in px
const IPHONE = 390;
const MINUTE = 60_000;

// Plays inputs in order from a fresh Timer and returns the resulting state.
function play(...inputs) {
  return inputs.flat(Infinity).reduce((state, input) => timer.step(state, input), timer.initialState());
}

// A finger going down at y=fromY, moving to y=toY, and (unless `hold`) lifting there.
function drag({ fromY = 600, toY, side = IPAD, at = 0, hold = false }) {
  const inputs = [
    { type: 'touchStart', x: 400, y: fromY, shorterSide: side, at },
    { type: 'touchMove', x: 400, y: toY, at: at + 100 },
  ];
  if (!hold) inputs.push({ type: 'touchEnd', x: 400, y: toY, at: at + 120 });
  return inputs;
}

const tick = (at) => ({ type: 'tick', at });
const minutesLeft = (state) => timer.view(state).minutesLeft;

test('a new Timer shows 0 Minutes Left', () => {
  assert.equal(minutesLeft(timer.initialState()), 0);
});

test('dragging up 40% of the shorter side sets 25 minutes, on any screen', () => {
  assert.equal(minutesLeft(play(drag({ fromY: 600, toY: 600 - 0.4 * IPAD, side: IPAD, hold: true }))), 25);
  assert.equal(minutesLeft(play(drag({ fromY: 600, toY: 600 - 0.4 * IPHONE, side: IPHONE, hold: true }))), 25);
});

const TWENTY_FIVE = 600 - 0.4 * IPAD; // y that a drag from 600 must reach to set 25 on the iPad

test('letting go above 0 starts a Countdown that shows whole minutes, rounded up', () => {
  const started = play(drag({ toY: TWENTY_FIVE, at: 0 })); // let go at t=120ms
  const release = 120;
  assert.equal(minutesLeft(started), 25);
  assert.equal(minutesLeft(play(drag({ toY: TWENTY_FIVE }), tick(release + 30_000))), 25);
  assert.equal(minutesLeft(play(drag({ toY: TWENTY_FIVE }), tick(release + 23 * MINUTE + 59_000))), 2);
  assert.equal(minutesLeft(play(drag({ toY: TWENTY_FIVE }), tick(release + 24 * MINUTE))), 1);
  assert.equal(minutesLeft(play(drag({ toY: TWENTY_FIVE }), tick(release + 25 * MINUTE))), 0);
});

test('dragging back down during the same gesture lowers the number, which stays between 0 and 99', () => {
  const start = { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: 0 };
  const moveTo = (y, at) => ({ type: 'touchMove', x: 400, y, at });
  assert.equal(minutesLeft(play(start, moveTo(TWENTY_FIVE, 100), moveTo(600, 200))), 0);
  assert.equal(minutesLeft(play(start, moveTo(TWENTY_FIVE, 100), moveTo(600 - 0.4 * IPAD * (10 / 25), 200))), 10);
  assert.equal(minutesLeft(play(start, moveTo(-5000, 100))), 99);
  assert.equal(minutesLeft(play(start, moveTo(5000, 100))), 0);
});

test('a touch that moves less than 10 px is a Tap and never changes the time', () => {
  const wiggle = drag({ fromY: 600, toY: 592, side: IPHONE }); // 8 px: more than a minute's worth on an iPhone
  assert.equal(minutesLeft(play(wiggle)), 0);
  assert.equal(minutesLeft(play(wiggle, tick(MINUTE))), 0, 'no Countdown was started');

  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const tapWhileRunning = drag({ fromY: 600, toY: 593, at: 5 * MINUTE });
  assert.equal(minutesLeft(play(running, tapWhileRunning, tick(10 * MINUTE + 120))), 15);
});

test('letting go at 0 starts nothing, and cancels a running Countdown', () => {
  const upAndBack = [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: 0 },
    { type: 'touchMove', x: 400, y: 500, at: 50 },
    { type: 'touchMove', x: 400, y: 600, at: 100 },
    { type: 'touchEnd', x: 400, y: 600, at: 120 },
  ];
  assert.equal(minutesLeft(play(upAndBack, tick(MINUTE))), 0);

  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const toZero = drag({ fromY: 300, toY: 900, at: 5 * MINUTE }); // drag far down at 20 left
  assert.equal(minutesLeft(play(running, toZero, tick(6 * MINUTE))), 0);
});

test('dragging during a Countdown changes the Minutes Left, and counting continues from the new number', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const fiveMinutes = 0.4 * IPAD * (5 / 25);
  const pressed = 5 * MINUTE + 120; // 20 left
  const addFive = drag({ fromY: 600, toY: 600 - fiveMinutes, at: pressed, hold: true });
  assert.equal(minutesLeft(play(running, addFive)), 25, 'shows the dragged number while dragging');

  const letGo = { type: 'touchEnd', x: 400, y: 600 - fiveMinutes, at: pressed + 120 };
  assert.equal(minutesLeft(play(running, addFive, letGo)), 25);
  assert.equal(minutesLeft(play(running, addFive, letGo, tick(pressed + 120 + 10 * MINUTE))), 15);
});

test('an interrupted touch is dropped: it neither starts nor changes a Countdown', () => {
  const start = { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: 0 };
  const move = { type: 'touchMove', x: 400, y: 450, at: 100 };
  const cancel = { type: 'touchCancel', at: 150 };
  assert.equal(minutesLeft(play(start, move, cancel, tick(MINUTE))), 0, 'idle stays idle');

  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const interrupted = [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: 5 * MINUTE },
    { type: 'touchMove', x: 400, y: 900, at: 5 * MINUTE + 100 },
    { type: 'touchCancel', at: 5 * MINUTE + 150 },
  ];
  assert.equal(minutesLeft(play(running, interrupted, tick(10 * MINUTE + 120))), 15, 'Countdown untouched');
});

test('a Drag during a Countdown that ends on the same number leaves the Countdown alone', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const at = 4 * MINUTE + 30_000; // 20m30s left, shows 21
  const upAndBack = [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at },
    { type: 'touchMove', x: 400, y: 580, at: at + 50 },
    { type: 'touchEnd', x: 400, y: 600, at: at + 100 },
  ];
  // The Countdown ends at 25m + 120ms, exactly as if there had been no Drag.
  assert.equal(minutesLeft(play(running, upAndBack, tick(25 * MINUTE + 120))), 0);
  assert.equal(minutesLeft(play(running, upAndBack, tick(25 * MINUTE + 119))), 1);
});

test('letting go counts where the finger lifted, even past the last move', () => {
  const tenMinutes = 0.4 * IPAD * (10 / 25);
  const flick = [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: 0 },
    { type: 'touchEnd', x: 400, y: 600 - tenMinutes, at: 80 },
  ];
  assert.equal(minutesLeft(play(flick)), 10);
});

const ENDS_AT = 25 * MINUTE + 120; // a 25-minute Countdown let go at t=120 ends here
const finished = (state) => timer.view(state).finished;

test('a Countdown that reaches 0 is Finished', () => {
  const running = drag({ toY: TWENTY_FIVE });
  assert.equal(finished(play(running)), false);
  assert.equal(finished(play(running, tick(ENDS_AT - 1))), false);
  assert.equal(finished(play(running, tick(ENDS_AT))), true);
  assert.equal(minutesLeft(play(running, tick(ENDS_AT + 5 * MINUTE))), 0);
  assert.equal(finished(play(running, tick(ENDS_AT + 5 * MINUTE))), true, 'stays Finished');
  assert.equal(finished(timer.initialState()), false, 'a new Timer is not Finished');
});

test('a Tap while Finished clears it back to a quiet 0', () => {
  const finishedTimer = [drag({ toY: TWENTY_FIVE }), tick(ENDS_AT)];
  const tap = drag({ fromY: 600, toY: 603, at: ENDS_AT + MINUTE });
  const cleared = play(finishedTimer, tap);
  assert.equal(finished(cleared), false);
  assert.equal(minutesLeft(cleared), 0);
  assert.equal(finished(play(finishedTimer, tap, tick(ENDS_AT + 10 * MINUTE))), false, 'stays cleared');
});

test('a Drag while Finished that ends back at 0 also clears it', () => {
  const finishedTimer = [drag({ toY: TWENTY_FIVE }), tick(ENDS_AT)];
  const upAndBack = [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: ENDS_AT + MINUTE },
    { type: 'touchMove', x: 400, y: 500, at: ENDS_AT + MINUTE + 50 },
    { type: 'touchEnd', x: 400, y: 600, at: ENDS_AT + MINUTE + 100 },
  ];
  assert.equal(finished(play(finishedTimer, upAndBack)), false);
});

test('a Drag while Finished sets a new number and starts a new Countdown', () => {
  const finishedTimer = [drag({ toY: TWENTY_FIVE }), tick(ENDS_AT)];
  const tenMinutes = 0.4 * IPAD * (10 / 25);
  const at = ENDS_AT + MINUTE;
  const dragging = play(finishedTimer, drag({ fromY: 600, toY: 600 - tenMinutes, at, hold: true }));
  assert.equal(minutesLeft(dragging), 10);
  assert.equal(finished(dragging), false, 'no pulse while dragging');

  const restarted = play(finishedTimer, drag({ fromY: 600, toY: 600 - tenMinutes, at }));
  assert.equal(finished(restarted), false);
  assert.equal(minutesLeft(timer.step(restarted, tick(at + 120 + 5 * MINUTE))), 5);
});

// A finger held still on the screen from `from` until it lifts at `to`.
const heldTap = (from, to) => [
  { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: from },
  tick(Math.round((from + to) / 2)),
  { type: 'touchEnd', x: 400, y: 601, at: to },
];

test('a finger held still while the Countdown reaches 0 sees the pulsing 0', () => {
  const running = drag({ toY: TWENTY_FIVE });
  const holding = play(running, heldTap(ENDS_AT - 30_000, ENDS_AT + 10_000).slice(0, 2), tick(ENDS_AT + 5_000));
  assert.equal(minutesLeft(holding), 0);
  assert.equal(finished(holding), true);
});

test('a Tap that began before the Countdown reached 0 does not clear Finished', () => {
  const running = drag({ toY: TWENTY_FIVE });
  assert.equal(finished(play(running, heldTap(ENDS_AT - 500, ENDS_AT + 200))), true);
});

test('a Drag back to the same number while the Countdown runs out leaves it Finished', () => {
  const running = drag({ toY: TWENTY_FIVE });
  const start = ENDS_AT - 20_000; // shows 1
  const upAndBack = [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: start },
    { type: 'touchMove', x: 400, y: 570, at: start + 100 },
    { type: 'touchEnd', x: 400, y: 600, at: ENDS_AT + 10_000 },
  ];
  assert.equal(finished(play(running, upAndBack)), true);
});

// --- Controls ---

const tap = (at) => drag({ fromY: 600, toY: 602, at });
const controls = (state) => timer.view(state).controls;
const running = () => drag({ toY: TWENTY_FIVE }); // a 25-minute Countdown, let go at t=120

test('during a Countdown a Tap shows the Controls and another Tap hides them', () => {
  assert.equal(controls(play(running())).shown, false);
  assert.equal(controls(play(running(), tap(MINUTE))).shown, true);
  assert.equal(controls(play(running(), tap(MINUTE), tap(2 * MINUTE))).shown, false);
});

test('a Drag never toggles the Controls, not even a long sideways Drag', () => {
  const sideways = (at) => [
    { type: 'touchStart', x: 100, y: 600, shorterSide: IPAD, at },
    { type: 'touchMove', x: 300, y: 600, at: at + 100 },
    { type: 'touchEnd', x: 300, y: 600, at: at + 120 },
  ];
  assert.equal(controls(play(running(), sideways(MINUTE))).shown, false);
  assert.equal(controls(play(running(), tap(MINUTE), sideways(2 * MINUTE))).shown, true, 'and never hides them');
});

test('the Controls stay hidden while they have nothing to show', () => {
  assert.equal(controls(play(tap(0))).shown, false, 'a Tap on an idle Timer shows nothing');
  assert.equal(controls(play(tap(0), drag({ toY: TWENTY_FIVE, at: MINUTE }))).shown, false, 'and nothing pops up later');
  const cancelled = play(running(), tap(MINUTE), drag({ fromY: 300, toY: 900, at: 2 * MINUTE }));
  assert.equal(controls(cancelled).shown, false, 'cancelling the Countdown hides them');
});

const press = (button, at) => ({ type: 'button', button, at });
const paused = (state) => timer.view(state).paused;

test('during a Countdown the Controls hold Pause, which freezes the Minutes Left and dims the digits', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  assert.deepEqual(controls(play(running)).buttons, ['pause']);
  assert.deepEqual(controls(timer.initialState()).buttons, [], 'nothing to pause when idle');
  assert.equal(paused(play(running)), false);

  const pausedAt = 5 * MINUTE + 30_120; // 19m30s left, shows 20
  const pausedTimer = play(running, press('pause', pausedAt));
  assert.equal(paused(pausedTimer), true);
  assert.equal(minutesLeft(pausedTimer), 20);
  assert.equal(minutesLeft(timer.step(pausedTimer, tick(pausedAt + 30 * MINUTE))), 20, 'frozen');
  assert.equal(finished(timer.step(pausedTimer, tick(pausedAt + 30 * MINUTE))), false, 'never Finishes while Paused');
});

test('while Paused the Controls hold Resume, which continues the Countdown from the frozen time', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const pausedAt = 5 * MINUTE + 30_120; // 19m30s left
  const resumedAt = pausedAt + 60 * MINUTE;
  assert.deepEqual(controls(play(running, press('pause', pausedAt))).buttons, ['resume']);

  const resumed = play(running, press('pause', pausedAt), press('resume', resumedAt));
  assert.equal(paused(resumed), false);
  assert.deepEqual(controls(resumed).buttons, ['pause']);
  assert.equal(minutesLeft(timer.step(resumed, tick(resumedAt + 9 * MINUTE + 30_000))), 10);
  assert.equal(finished(timer.step(resumed, tick(resumedAt + 19 * MINUTE + 30_000))), true);
});

test('letting go of a Drag while Paused starts a fresh Countdown from the new number', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const pausedAt = 5 * MINUTE + 30_120; // shows 20
  const twoMinutes = 0.4 * IPAD * (2 / 25);
  const at = pausedAt + MINUTE;
  const fresh = play(running, press('pause', pausedAt), drag({ fromY: 600, toY: 600 - twoMinutes, at }));
  assert.equal(paused(fresh), false);
  assert.equal(minutesLeft(fresh), 22);
  assert.equal(minutesLeft(timer.step(fresh, tick(at + 120 + 2 * MINUTE))), 20, 'counting');

  const sameNumber = play(running, press('pause', pausedAt), [
    { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at },
    { type: 'touchMove', x: 400, y: 580, at: at + 50 },
    { type: 'touchEnd', x: 400, y: 600, at: at + 100 },
  ]);
  assert.equal(paused(sameNumber), false, 'a Drag always means "count down from this"');
  assert.equal(minutesLeft(timer.step(sameNumber, tick(at + 100 + 10 * MINUTE))), 10);

  const toZero = play(running, press('pause', pausedAt), drag({ fromY: 300, toY: 900, at }));
  assert.equal(paused(toZero), false);
  assert.equal(minutesLeft(toZero), 0);
  assert.deepEqual(controls(toZero).buttons, []);
});

test('the Controls hide when the Timer becomes Finished, and a Tap while Finished does not show them', () => {
  const running = drag({ toY: TWENTY_FIVE }); // ends at ENDS_AT
  const shownThenFinished = play(running, tap(MINUTE), tick(ENDS_AT));
  assert.equal(controls(play(running, tap(MINUTE))).shown, true);
  assert.equal(controls(shownThenFinished).shown, false);

  const cleared = timer.step(timer.step(shownThenFinished, tap(ENDS_AT + MINUTE)[0]), tap(ENDS_AT + MINUTE)[2]);
  assert.equal(finished(cleared), false);
  assert.equal(controls(cleared).shown, false, 'the Tap only cleared Finished');
});

test('the digits are not dimmed while Dragging a Paused Timer', () => {
  const pausedTimer = [running(), press('pause', 5 * MINUTE)];
  const dragging = play(pausedTimer, drag({ fromY: 600, toY: 500, at: 6 * MINUTE, hold: true }));
  assert.equal(paused(dragging), false);
});

test('Pause and Resume are ignored while a finger is on the Timer', () => {
  const holding = [running(), { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: 5 * MINUTE }];
  assert.equal(paused(play(holding, press('pause', 5 * MINUTE + 50))), false);
});

// --- Saving and restoring ---

// What the shell does: save what the Timer says is worth keeping, as JSON, and restore it on launch.
const saved = (state) => JSON.parse(JSON.stringify(timer.saveable(state)));
const reopen = (state, at) => timer.restore(saved(state), at);

test('a running Countdown is restored with the right Minutes Left after the app was closed', () => {
  const closedAt = 5 * MINUTE + 120; // 20 left
  const reopened = reopen(play(running(), tick(closedAt)), closedAt + 10 * MINUTE);
  assert.equal(minutesLeft(reopened), 10);
  assert.equal(finished(reopened), false);
  assert.equal(minutesLeft(timer.step(reopened, tick(closedAt + 15 * MINUTE))), 5, 'and keeps counting');
});

test('a Countdown that ended while the app was closed opens as Finished', () => {
  const reopened = reopen(play(running(), tick(MINUTE)), ENDS_AT + 60 * MINUTE);
  assert.equal(finished(reopened), true);
  assert.equal(minutesLeft(reopened), 0);
  assert.equal(controls(reopened).shown, false);
});

test('a Paused Timer comes back Paused, dimmed, at the same number', () => {
  const pausedTimer = play(running(), press('pause', 5 * MINUTE + 30_120)); // 19m30s left, shows 20
  const reopened = reopen(pausedTimer, 5 * 24 * 60 * MINUTE);
  assert.equal(paused(reopened), true);
  assert.equal(minutesLeft(reopened), 20);
  assert.deepEqual(controls(reopened).buttons, ['resume']);
});

test('a finger that was down when the app closed is forgotten', () => {
  const holding = play(running(), { type: 'touchStart', x: 400, y: 600, shorterSide: IPAD, at: MINUTE }, { type: 'touchMove', x: 400, y: 200, at: MINUTE + 50 });
  const reopened = reopen(holding, 2 * MINUTE + 120);
  assert.equal(minutesLeft(reopened), 23, 'the half-finished Drag is dropped');
});

test('missing or unreadable saved state starts a quiet 0', () => {
  const tooFar = 10 * MINUTE + 100 * MINUTE;
  for (const junk of [
    null,
    undefined,
    'nonsense',
    42,
    {},
    { endsAt: 'soon' },
    { endsAt: null, pausedLeft: -3, controlsShown: false },
    { endsAt: null, pausedLeft: 0, controlsShown: true },
    { endsAt: tooFar, pausedLeft: null, controlsShown: false },
    { endsAt: null, pausedLeft: 100 * MINUTE, controlsShown: false },
  ]) {
    const state = timer.restore(junk, 10 * MINUTE);
    const view = timer.view(state);
    assert.equal(view.minutesLeft, 0, `for ${JSON.stringify(junk)}`);
    assert.equal(view.finished, false, `for ${JSON.stringify(junk)}`);
    assert.equal(view.paused, false, `for ${JSON.stringify(junk)}`);
  }
});

test('what is saved changes only when the Timer does, not as time passes or a finger moves', () => {
  const counting = play(running());
  const later = timer.step(counting, tick(3 * MINUTE));
  assert.deepEqual(timer.saveable(later), timer.saveable(counting));
  const dragging = play(running(), drag({ fromY: 600, toY: 400, at: MINUTE, hold: true }));
  assert.deepEqual(timer.saveable(dragging), timer.saveable(counting));
  assert.notDeepEqual(timer.saveable(play(running(), press('pause', MINUTE))), timer.saveable(counting));
});

// --- Keeping the screen awake ---

const keepAwake = (state) => timer.view(state).keepAwake;

test('the screen is kept awake only while a Countdown is running', () => {
  assert.equal(keepAwake(timer.initialState()), false, 'idle');
  assert.equal(keepAwake(play(running())), true, 'running');
  assert.equal(keepAwake(play(running(), drag({ fromY: 600, toY: 500, at: MINUTE, hold: true }))), true, 'Dragging a running Countdown');
  assert.equal(keepAwake(play(running(), press('pause', MINUTE))), false, 'Paused');
  assert.equal(keepAwake(play(running(), press('pause', MINUTE), press('resume', 2 * MINUTE))), true, 'resumed');
  assert.equal(keepAwake(play(running(), tick(ENDS_AT))), false, 'Finished');
});
