import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timer } from '../tools/timer.js';

const IPAD = 820; // shorter side in px
const IPHONE = 390;
const MINUTE = 60_000;

// The screens touches happen on, in portrait, in px.
const IPAD_SCREEN = { width: IPAD, height: 1180 };
const IPHONE_SCREEN = { width: IPHONE, height: 844 };
const landscape = ({ width, height }) => ({ width: height, height: width });

// Touch inputs as the shell sends them: each carries the screen's size, and a touch start
// also carries its shorter side.
const touchStart = (x, y, at, screen = IPAD_SCREEN) => ({
  type: 'touchStart',
  x,
  y,
  ...screen,
  shorterSide: Math.min(screen.width, screen.height),
  at,
});
const touchMove = (x, y, at, screen = IPAD_SCREEN) => ({ type: 'touchMove', x, y, ...screen, at });
const touchEnd = (x, y, at, screen = IPAD_SCREEN) => ({ type: 'touchEnd', x, y, ...screen, at });

// Plays inputs in order from `state` and returns the resulting state.
function playFrom(state, ...inputs) {
  return inputs.flat(Infinity).reduce((current, input) => timer.step(current, input), state);
}
// Plays inputs in order from a fresh Timer.
const play = (...inputs) => playFrom(timer.initialState(), ...inputs);

// A finger going down at y=fromY, moving to y=toY, and (unless `hold`) lifting there.
function drag({ fromY = 600, toY, screen = IPAD_SCREEN, at = 0, hold = false }) {
  const inputs = [touchStart(400, fromY, at, screen), touchMove(400, toY, at + 100, screen)];
  if (!hold) inputs.push(touchEnd(400, toY, at + 120, screen));
  return inputs;
}

const tick = (at) => ({ type: 'tick', at });
const minutesLeft = (state) => timer.view(state).minutesLeft;

test('a new Timer shows 0 Minutes Left', () => {
  assert.equal(minutesLeft(timer.initialState()), 0);
});

test('dragging up 40% of the shorter side sets 25 minutes, on any screen', () => {
  assert.equal(minutesLeft(play(drag({ fromY: 600, toY: 600 - 0.4 * IPAD, hold: true }))), 25);
  assert.equal(minutesLeft(play(drag({ fromY: 600, toY: 600 - 0.4 * IPHONE, screen: IPHONE_SCREEN, hold: true }))), 25);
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
  const start = touchStart(400, 600, 0);
  const moveTo = (y, at) => touchMove(400, y, at);
  assert.equal(minutesLeft(play(start, moveTo(TWENTY_FIVE, 100), moveTo(600, 200))), 0);
  assert.equal(minutesLeft(play(start, moveTo(TWENTY_FIVE, 100), moveTo(600 - 0.4 * IPAD * (10 / 25), 200))), 10);
  assert.equal(minutesLeft(play(start, moveTo(-5000, 100))), 99);
  assert.equal(minutesLeft(play(start, moveTo(5000, 100))), 0);
});

test('a touch that moves less than 10 px is a Tap and never changes the time', () => {
  const wiggle = drag({ fromY: 600, toY: 592, screen: IPHONE_SCREEN }); // 8 px: more than a minute's worth on an iPhone
  assert.equal(minutesLeft(play(wiggle)), 0);
  assert.equal(minutesLeft(play(wiggle, tick(MINUTE))), 0, 'no Countdown was started');

  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const tapWhileRunning = drag({ fromY: 600, toY: 593, at: 5 * MINUTE });
  assert.equal(minutesLeft(play(running, tapWhileRunning, tick(10 * MINUTE + 120))), 15);
});

test('letting go at 0 starts nothing, and cancels a running Countdown', () => {
  const upAndBack = [
    touchStart(400, 600, 0),
    touchMove(400, 500, 50),
    touchMove(400, 600, 100),
    touchEnd(400, 600, 120),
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

  const letGo = touchEnd(400, 600 - fiveMinutes, pressed + 120);
  assert.equal(minutesLeft(play(running, addFive, letGo)), 25);
  assert.equal(minutesLeft(play(running, addFive, letGo, tick(pressed + 120 + 10 * MINUTE))), 15);
});

test('an interrupted touch is dropped: it neither starts nor changes a Countdown', () => {
  const start = touchStart(400, 600, 0);
  const move = touchMove(400, 450, 100);
  const cancel = { type: 'touchCancel', at: 150 };
  assert.equal(minutesLeft(play(start, move, cancel, tick(MINUTE))), 0, 'idle stays idle');

  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const interrupted = [
    touchStart(400, 600, 5 * MINUTE),
    touchMove(400, 900, 5 * MINUTE + 100),
    { type: 'touchCancel', at: 5 * MINUTE + 150 },
  ];
  assert.equal(minutesLeft(play(running, interrupted, tick(10 * MINUTE + 120))), 15, 'Countdown untouched');
});

test('a Drag during a Countdown that ends on the same number leaves the Countdown alone', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  const at = 4 * MINUTE + 30_000; // 20m30s left, shows 21
  const upAndBack = [
    touchStart(400, 600, at),
    touchMove(400, 580, at + 50),
    touchEnd(400, 600, at + 100),
  ];
  // The Countdown ends at 25m + 120ms, exactly as if there had been no Drag.
  assert.equal(minutesLeft(play(running, upAndBack, tick(25 * MINUTE + 120))), 0);
  assert.equal(minutesLeft(play(running, upAndBack, tick(25 * MINUTE + 119))), 1);
});

test('letting go counts where the finger lifted, even past the last move', () => {
  const tenMinutes = 0.4 * IPAD * (10 / 25);
  const flick = [
    touchStart(400, 600, 0),
    touchEnd(400, 600 - tenMinutes, 80),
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
    touchStart(400, 600, ENDS_AT + MINUTE),
    touchMove(400, 500, ENDS_AT + MINUTE + 50),
    touchEnd(400, 600, ENDS_AT + MINUTE + 100),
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
  touchStart(400, 600, from),
  tick(Math.round((from + to) / 2)),
  touchEnd(400, 601, to),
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
    touchStart(400, 600, start),
    touchMove(400, 570, start + 100),
    touchEnd(400, 600, ENDS_AT + 10_000),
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
    touchStart(100, 600, at),
    touchMove(300, 600, at + 100),
    touchEnd(300, 600, at + 120),
  ];
  assert.equal(controls(play(running(), sideways(MINUTE))).shown, false);
  assert.equal(controls(play(running(), tap(MINUTE), sideways(2 * MINUTE))).shown, true, 'and never hides them');
});

const LIGHT = '#c8d0db';
const RED = '#e8898a';
const GRAY = '#7d8796';
// The three color dots, in order, with the named one ringed (none while the Pen is off). Each
// label says what a press does, so the ringed dot's says it turns the Pen off.
const dot = (name, color, label, selected) => ({
  name,
  color,
  label: name === selected ? 'Stop writing' : label,
  selected: name === selected,
});
const dots = (selected = null) => [
  dot('light', LIGHT, 'Write in light', selected),
  dot('red', RED, 'Write in red', selected),
  dot('gray', GRAY, 'Write in gray', selected),
];

// --- The Controls Button ---

const press = (button, at) => ({ type: 'button', button, at });
// The Controls Button, as the view lists it: its label says what a press does.
const SHOW_CONTROLS = { name: 'controls', label: 'Show the Controls' };
const HIDE_CONTROLS = { name: 'controls', label: 'Hide the Controls' };
// The buttons the view lists while the Controls are showing: the Controls Button, then these.
const showing = (...buttons) => [HIDE_CONTROLS, ...buttons];
// The buttons the Controls offer once the Controls Button shows them at `at`, from hidden.
const buttonsOnceShown = (state, at) => controls(timer.step(state, press('controls', at))).buttons;

test('while the Controls are hidden, the Controls Button is listed on its own, labeled Show the Controls', () => {
  assert.deepEqual(controls(timer.initialState()), { shown: false, buttons: [SHOW_CONTROLS] });
  assert.deepEqual(controls(play(running())), { shown: false, buttons: [SHOW_CONTROLS] }, 'during a Countdown');
  assert.deepEqual(controls(play(running(), tap(MINUTE), tap(2 * MINUTE))), { shown: false, buttons: [SHOW_CONTROLS] }, 'hidden again by a Tap');
});

test('while the Controls are showing, the Controls Button comes first, labeled Hide the Controls', () => {
  assert.deepEqual(controls(play(tap(0))).buttons, showing(...dots()));
  assert.deepEqual(controls(play(running(), tap(MINUTE))).buttons, showing('pause', ...dots()));
});

test('pressing the Controls Button shows the Controls, and pressing it again hides them', () => {
  const shown = play(running(), press('controls', MINUTE));
  assert.deepEqual(controls(shown), { shown: true, buttons: [HIDE_CONTROLS, 'pause', ...dots()] });
  assert.deepEqual(controls(playFrom(shown, press('controls', 2 * MINUTE))), { shown: false, buttons: [SHOW_CONTROLS] });
  assert.equal(controls(play(tap(0), press('controls', MINUTE))).shown, false, 'it hides Controls a Tap showed');
  assert.equal(controls(play(press('controls', 0), tap(MINUTE))).shown, false, 'and a Tap hides Controls it showed');
});

test('a press on the Controls Button is ignored while a finger is on the Timer', () => {
  const holding = [running(), touchStart(400, 600, MINUTE)];
  assert.deepEqual(controls(play(holding, press('controls', MINUTE + 50))), { shown: false, buttons: [SHOW_CONTROLS] });
  const shownHolding = [running(), tap(MINUTE), touchStart(400, 600, 2 * MINUTE)];
  assert.equal(controls(play(shownHolding, press('controls', 2 * MINUTE + 50))).shown, true, 'nor does it hide them');
});

test('the Controls Button shows and hides the Controls while Finished, and never stops Finished', () => {
  const finishedTimer = [running(), tick(ENDS_AT)];
  const shown = play(finishedTimer, press('controls', ENDS_AT + MINUTE));
  assert.equal(finished(shown), true);
  assert.deepEqual(controls(shown), { shown: true, buttons: [HIDE_CONTROLS, ...dots()] });
  const hidden = playFrom(shown, press('controls', ENDS_AT + 2 * MINUTE));
  assert.equal(finished(hidden), true);
  assert.equal(controls(hidden).shown, false);
  assert.equal(finished(playFrom(hidden, tick(ENDS_AT + 60 * MINUTE))), true, 'only a Tap or a Drag clears it');
});

test('the Controls Button never changes the Countdown, Paused or the Ink', () => {
  // What the Timer shows apart from the Controls and the Time Left, which shows with them.
  const apartFromControls = (state) => {
    const { controls: _, timeLeft: __, ...rest } = timer.view(state);
    return rest;
  };
  const threePresses = (at) => [press('controls', at), press('controls', at + 100), press('controls', at + 200)];
  const written = [penOn(0), stroke(RIGHT_THEN_DOWN, { at: 1000 }), press('light', 2000)]; // a Stroke, the Pen off
  for (const [label, before] of [
    ['running', [written, drag({ toY: TWENTY_FIVE, at: 3000 })]],
    ['Paused', [written, drag({ toY: TWENTY_FIVE, at: 3000 }), press('pause', 4000)]],
  ]) {
    assert.equal(minutesLeft(play(before)), 25, `${label}: the Countdown really started`);
    const pressed = play(before, threePresses(5000), tick(10 * MINUTE));
    assert.deepEqual(apartFromControls(pressed), apartFromControls(play(before, tick(10 * MINUTE))), label);
  }
});

test('a Tap at an idle 0 shows the Controls, which hold the light, red and gray color dots', () => {
  assert.equal(controls(play(tap(0))).shown, true);
  assert.deepEqual(controls(play(tap(0))).buttons, showing(...dots()));
  assert.equal(controls(play(tap(0), tap(MINUTE))).shown, false, 'and another Tap hides them');
  const canceled = play(running(), tap(MINUTE), drag({ fromY: 300, toY: 900, at: 2 * MINUTE }));
  assert.equal(controls(canceled).shown, true, 'canceling the Countdown leaves them showing');
  assert.deepEqual(controls(canceled).buttons, showing(...dots()));
});

const paused = (state) => timer.view(state).paused;

test('during a Countdown the Controls hold Pause, which freezes the Minutes Left and dims the digits', () => {
  const running = drag({ toY: TWENTY_FIVE }); // 25 minutes, let go at t=120
  assert.deepEqual(controls(play(running, press('controls', 200))).buttons, showing('pause', ...dots()));
  assert.deepEqual(controls(play(press('controls', 0))).buttons, showing(...dots()), 'nothing to pause when idle');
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
  assert.deepEqual(controls(play(running, press('controls', 200), press('pause', pausedAt))).buttons, showing('resume', ...dots()));

  const resumed = play(running, press('controls', 200), press('pause', pausedAt), press('resume', resumedAt));
  assert.equal(paused(resumed), false);
  assert.deepEqual(controls(resumed).buttons, showing('pause', ...dots()));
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
    touchStart(400, 600, at),
    touchMove(400, 580, at + 50),
    touchEnd(400, 600, at + 100),
  ]);
  assert.equal(paused(sameNumber), false, 'a Drag always means "count down from this"');
  assert.equal(minutesLeft(timer.step(sameNumber, tick(at + 100 + 10 * MINUTE))), 10);

  const toZero = play(running, press('controls', 200), press('pause', pausedAt), drag({ fromY: 300, toY: 900, at }));
  assert.equal(paused(toZero), false);
  assert.equal(minutesLeft(toZero), 0);
  assert.deepEqual(controls(toZero).buttons, showing(...dots()));
});

test('reaching Finished leaves the Controls as they were, and a Tap while Finished only clears it', () => {
  const running = drag({ toY: TWENTY_FIVE }); // ends at ENDS_AT
  const shownThenFinished = play(running, tap(MINUTE), tick(ENDS_AT));
  assert.equal(finished(shownThenFinished), true);
  assert.deepEqual(controls(shownThenFinished), { shown: true, buttons: showing(...dots()) });
  const hiddenThenFinished = play(running, tick(ENDS_AT));
  assert.deepEqual(controls(hiddenThenFinished), { shown: false, buttons: [SHOW_CONTROLS] });

  const clearedShown = playFrom(shownThenFinished, tap(ENDS_AT + MINUTE));
  assert.equal(finished(clearedShown), false);
  assert.equal(controls(clearedShown).shown, true, 'the Tap only cleared Finished: the Controls still show');
  const clearedHidden = playFrom(hiddenThenFinished, tap(ENDS_AT + MINUTE));
  assert.equal(finished(clearedHidden), false);
  assert.equal(controls(clearedHidden).shown, false, 'and still hidden');
});

test('the digits are not dimmed while Dragging a Paused Timer', () => {
  const pausedTimer = [running(), press('pause', 5 * MINUTE)];
  const dragging = play(pausedTimer, drag({ fromY: 600, toY: 500, at: 6 * MINUTE, hold: true }));
  assert.equal(paused(dragging), false);
});

test('Pause and Resume are ignored while a finger is on the Timer', () => {
  const holding = [running(), touchStart(400, 600, 5 * MINUTE)];
  assert.equal(paused(play(holding, press('pause', 5 * MINUTE + 50))), false);
});

// --- Ink ---

const penOn = (at = 0) => [tap(at), press('light', at + 200)]; // show the Controls, then tap the dot

test('tapping the light dot turns the Pen on: the dot is ringed and labeled Stop writing', () => {
  assert.deepEqual(controls(play(penOn())).buttons, showing(...dots('light')));
  assert.deepEqual(controls(play(running(), penOn(MINUTE))).buttons, showing('pause', ...dots('light')));
});

test('each dot turns the Pen on in its color, and another dot switches color without turning it off', () => {
  for (const color of ['light', 'red', 'gray']) {
    assert.deepEqual(controls(play(tap(0), press(color, 200))).buttons, showing(...dots(color)));
  }
  const switched = play(tap(0), press('red', 200), press('gray', 300));
  assert.deepEqual(controls(switched).buttons, showing(...dots('gray')), 'only the current color is ringed');
  assert.deepEqual(controls(playFrom(switched, press('gray', 400))).buttons, showing(...dots()), 'and none once the Pen is off');
});

test('tapping the ringed dot turns the Pen off and the ring goes, and a Drag then sets the time again', () => {
  const penOff = play(penOn(), press('light', 500));
  assert.deepEqual(controls(penOff).buttons, showing(...dots()));
  assert.equal(minutesLeft(playFrom(penOff, drag({ toY: TWENTY_FIVE, at: 1000 }))), 25);
  const switchedThenOff = play(tap(0), press('red', 200), press('gray', 300), press('gray', 400));
  assert.deepEqual(controls(switchedThenOff).buttons, showing(...dots()), 'after switching, the new ringed dot turns it off');
});

test('there is no Stop button, and a stop press does nothing', () => {
  const before = play(penOn());
  assert.deepEqual(timer.view(playFrom(before, press('stop', 500))), timer.view(playFrom(before, tick(500))));
});

// A finger going down at the first [x, y] in px, moving through the rest, and (unless `hold`)
// lifting at the last, 100 ms apart.
function stroke(points, { at = 1000, screen = IPAD_SCREEN, hold = false } = {}) {
  const [[x, y], ...rest] = points;
  const moves = rest.map(([x, y], i) => touchMove(x, y, at + 100 * (i + 1), screen));
  const inputs = [touchStart(x, y, at, screen), ...moves];
  if (!hold) inputs.push(touchEnd(...points.at(-1), at + 100 * points.length, screen));
  return inputs;
}
const strokes = (state) => timer.view(state).ink.strokes;

// On the iPad (820 x 1180) the center is (410, 590), and 82 px is 0.1 of the shorter side.
const RIGHT_THEN_DOWN = [[410, 590], [492, 590], [492, 672]];
const RIGHT_THEN_DOWN_INK = [{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }];

test('with the Pen on, a Drag lays down a light Stroke that starts where the touch started', () => {
  assert.deepEqual(strokes(play(penOn(), stroke(RIGHT_THEN_DOWN))), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }]);
  assert.deepEqual(strokes(play(penOn(), stroke(RIGHT_THEN_DOWN, { hold: true }))), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }], 'shown while writing');
  assert.equal(timer.view(play(penOn(), stroke(RIGHT_THEN_DOWN))).ink.width, 0.0084);
  assert.deepEqual(strokes(timer.initialState()), [], 'a new Timer has no Ink');
});

test('the same gesture gives the same Ink on an iPad and an iPhone, in portrait and landscape', () => {
  // The same Stroke, from each screen's center, 0.1 of its shorter side right and then down.
  const onIPhone = [[195, 422], [234, 422], [234, 461]]; // center (195, 422), 39 px = 0.1
  const onIPadLandscape = [[590, 410], [672, 410], [672, 492]]; // center (590, 410)
  const onIPhoneLandscape = [[422, 195], [461, 195], [461, 234]];
  const ink = [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }];
  assert.deepEqual(strokes(play(penOn(), stroke(onIPhone, { screen: IPHONE_SCREEN }))), ink);
  assert.deepEqual(strokes(play(penOn(), stroke(onIPadLandscape, { screen: landscape(IPAD_SCREEN) }))), ink);
  assert.deepEqual(strokes(play(penOn(), stroke(onIPhoneLandscape, { screen: landscape(IPHONE_SCREEN) }))), ink);
});

test('each Stroke keeps the color it was drawn in when the Pen switches color', () => {
  const written = play(
    tap(0),
    press('red', 200),
    stroke(RIGHT_THEN_DOWN, { at: 1000 }),
    press('gray', 2000),
    stroke(RIGHT_THEN_DOWN, { at: 3000 }),
    press('light', 4000),
  );
  assert.deepEqual(strokes(written).map(({ color }) => color), [RED, GRAY]);
  const writing = playFrom(written, stroke(RIGHT_THEN_DOWN, { at: 5000, hold: true }));
  assert.deepEqual(strokes(writing).map(({ color }) => color), [RED, GRAY, LIGHT], 'the Stroke in progress too');
});

// --- The Pen only lives while the Controls are showing ---

test('hiding the Controls with the Controls Button turns the Pen off, and showing them again leaves it off', () => {
  const written = play(tap(0), press('red', 200), stroke(RIGHT_THEN_DOWN, { at: 1000 }));
  const hidden = playFrom(written, press('controls', 2000));
  assert.deepEqual(controls(hidden), { shown: false, buttons: [SHOW_CONTROLS] });
  const shownAgain = playFrom(hidden, press('controls', 3000));
  assert.deepEqual(controls(shownAgain).buttons, showing(...dots(), 'undo', 'clear'), 'no dot is ringed');
  assert.deepEqual(strokes(shownAgain), [{ color: RED, points: RIGHT_THEN_DOWN_INK }], 'the Ink stays');
  assert.equal(minutesLeft(playFrom(hidden, drag({ toY: TWENTY_FIVE, at: 4000 }))), 25, 'a Drag with the Controls hidden sets the time');
  assert.deepEqual(strokes(playFrom(shownAgain, press('undo', 4000))), [], 'Undo still works');
  const cleared = playFrom(shownAgain, press('clear', 4000));
  assert.deepEqual(strokes(cleared), [], 'and Clear');
  assert.deepEqual(strokes(playFrom(cleared, press('undo', 5000))), [{ color: RED, points: RIGHT_THEN_DOWN_INK }], 'and Undo after Clear');
});

// A finger going down at the iPad's center and lifting there without moving.
const DOT = [[410, 590]];
const DOT_INK = [{ x: 0, y: 0 }];

test('with the Pen on, a touch that does not move leaves a dot, a one-point Stroke, and the Controls stay as they are', () => {
  const dotted = play(penOn(), stroke(DOT, { at: 1000 }));
  assert.deepEqual(strokes(dotted), [{ color: LIGHT, points: DOT_INK }]);
  assert.deepEqual(controls(dotted), { shown: true, buttons: showing(...dots('light'), 'undo', 'clear') }, 'the Controls still show, the Pen still on');
  const inRed = play(tap(0), press('red', 200), stroke(DOT, { at: 1000 }));
  assert.deepEqual(strokes(inRed), [{ color: RED, points: DOT_INK }], "in the Pen's color");
});

test('with the Pen on, a touch that moves less than 10 px leaves exactly the Stroke it traced', () => {
  const accent = [[410, 590], [414, 590], [414, 594]]; // 4 px right, then 4 px down: about 0.0049 each
  const ticked = play(penOn(), stroke(accent, { at: 1000 }));
  assert.deepEqual(strokes(ticked), [{ color: LIGHT, points: [{ x: 0, y: 0 }, { x: 4 / IPAD, y: 0 }, { x: 4 / IPAD, y: 4 / IPAD }] }]);
  assert.equal(controls(ticked).shown, true, 'and the Controls stay showing');
});

test('with the Pen on, no touch shows or hides the Controls or changes the Minutes Left or the Countdown', () => {
  const shownWithPen = play(running(), penOn(MINUTE));
  for (const [label, touch] of [
    ['a dot', stroke(DOT, { at: 2 * MINUTE })],
    ['a touch that would be a Tap with the Pen off', tap(2 * MINUTE)],
    ['a long Stroke', stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE })],
  ]) {
    const touched = playFrom(shownWithPen, touch);
    assert.equal(controls(touched).shown, true, `${label} leaves the Controls showing`);
    assert.equal(minutesLeft(playFrom(touched, tick(3 * MINUTE + 1000))), 22, `${label} leaves the Countdown running`);
    assert.equal(strokes(touched).length, 1, `${label} is Ink`);
  }
});

test('with the Pen on, the Stroke in progress is shown from the moment the finger goes down', () => {
  const down = play(penOn(), touchStart(410, 590, 1000));
  assert.deepEqual(strokes(down), [{ color: LIGHT, points: DOT_INK }]);
  const nudged = playFrom(down, touchMove(414, 590, 1100));
  assert.deepEqual(strokes(nudged), [{ color: LIGHT, points: [{ x: 0, y: 0 }, { x: 4 / IPAD, y: 0 }] }], 'and grows with it under 10 px');
});

test('a color dot press while the Controls are hidden is ignored, so the Pen never turns on then', () => {
  const pressedHidden = play(press('red', 0));
  assert.deepEqual(controls(playFrom(pressedHidden, press('controls', 100))).buttons, showing(...dots()));
  assert.equal(hint(pressedHidden), HINT, 'the Pen is off, so the Hint still shows');
});

test('with the Pen off, a Tap hides the Controls and leaves the Pen off, and showing them again leaves it off', () => {
  const hidden = play(tap(0), press('gray', 200), press('gray', 300), tap(1000)); // the Pen on, then off again
  assert.equal(controls(hidden).shown, false);
  assert.deepEqual(controls(playFrom(hidden, tap(2000))).buttons, showing(...dots()));
  assert.deepEqual(controls(playFrom(hidden, press('controls', 2000))).buttons, showing(...dots()));
});

test('with the Pen on, a canceled touch drops its Stroke', () => {
  const canceled = play(penOn(), stroke(RIGHT_THEN_DOWN, { hold: true }), { type: 'touchCancel', at: 1500 });
  assert.deepEqual(strokes(canceled), []);
  assert.deepEqual(strokes(play(penOn(), stroke(RIGHT_THEN_DOWN), stroke(RIGHT_THEN_DOWN, { at: 2000, hold: true }), { type: 'touchCancel', at: 2500 })), [
    { color: LIGHT, points: RIGHT_THEN_DOWN_INK },
  ], 'earlier Strokes stay');
});

test('with the Pen on, a canceled touch that has not moved leaves no dot', () => {
  const canceled = play(penOn(), touchStart(410, 590, 1000), { type: 'touchCancel', at: 1100 });
  assert.deepEqual(strokes(canceled), []);
  assert.deepEqual(controls(canceled), { shown: true, buttons: showing(...dots('light')) }, 'and nothing else changes');
});

test('Undo, Clear and Undo after Clear treat dots like any other Stroke, and a new dot forgets the Ink a Clear set aside', () => {
  const written = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOT, { at: 2000 }));
  assert.deepEqual(strokes(playFrom(written, press('undo', 3000))), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }], 'Undo removes the dot');
  const cleared = playFrom(written, press('clear', 3000));
  assert.deepEqual(strokes(cleared), []);
  assert.deepEqual(strokes(playFrom(cleared, press('undo', 4000))), [
    { color: LIGHT, points: RIGHT_THEN_DOWN_INK },
    { color: LIGHT, points: DOT_INK },
  ], 'Undo after Clear brings the dot back too');
  const dottedAfterClear = playFrom(cleared, stroke(DOT, { at: 4000 }));
  const undone = playFrom(dottedAfterClear, press('undo', 5000));
  assert.deepEqual(strokes(undone), []);
  assert.deepEqual(controls(undone).buttons, showing(...dots('light')), 'the cleared Ink is gone for good');
});

test('a Stroke drops points that are very close to the last one it kept', () => {
  // 1 px apart on the iPad is about 0.0012 of the shorter side: too close to keep.
  const shaky = [[410, 590], [492, 590], [493, 590], [493, 591], [492, 672]];
  assert.deepEqual(strokes(play(penOn(), stroke(shaky)))[0].points, [{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }]);
});

test('with the Pen on, a Stroke never changes the Minutes Left or the Countdown', () => {
  const upward = [[410, 900], [410, 500], [410, 100]]; // would set a lot of minutes with the Pen off
  assert.equal(minutesLeft(play(penOn(), stroke(upward))), 0, 'idle stays idle');
  assert.equal(minutesLeft(play(penOn(), stroke(upward), tick(MINUTE))), 0);
  const writing = play(running(), penOn(MINUTE), stroke(upward, { at: 2 * MINUTE, hold: true }));
  assert.equal(minutesLeft(writing), 23, 'while writing');
  const written = play(running(), penOn(MINUTE), stroke(upward, { at: 2 * MINUTE }));
  assert.equal(minutesLeft(written), 23);
  assert.equal(finished(timer.step(written, tick(ENDS_AT))), true, 'the Countdown ends when it always would');
});

// Three different Strokes, so tests can tell which one Undo removed.
const DOWN = [[410, 590], [410, 672]];
const DOWN_INK = [{ x: 0, y: 0 }, { x: 0, y: 0.1 }];
const LEFT = [[410, 590], [328, 590]];
const LEFT_INK = [{ x: 0, y: 0 }, { x: -0.1, y: 0 }];

test('Undo removes Strokes one at a time, newest first, until none are left', () => {
  const written = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }), stroke(LEFT, { at: 3000 }));
  assert.deepEqual(controls(written).buttons, showing(...dots('light'), 'undo', 'clear'));

  const once = playFrom(written, press('undo', 4000));
  assert.deepEqual(strokes(once), [
    { color: LIGHT, points: RIGHT_THEN_DOWN_INK },
    { color: LIGHT, points: DOWN_INK },
  ]);
  const twice = playFrom(once, press('undo', 5000));
  assert.deepEqual(strokes(twice), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }]);
  assert.deepEqual(controls(twice).buttons, showing(...dots('light'), 'undo', 'clear'), 'still offered while a Stroke is left');

  const empty = playFrom(twice, press('undo', 6000));
  assert.deepEqual(strokes(empty), []);
  assert.deepEqual(controls(empty).buttons, showing(...dots('light')), 'not offered once nothing is left');
});

test('Undo is not offered when there is no Ink, and pressing it then changes nothing', () => {
  assert.deepEqual(controls(play(tap(0))).buttons, showing(...dots()), 'idle, Pen off');
  assert.deepEqual(controls(play(penOn())).buttons, showing(...dots('light')), 'Pen on, nothing written yet');
  for (const before of [play(tap(0)), play(penOn()), play(running(), penOn(MINUTE))]) {
    const at = before.now + 1000;
    assert.deepEqual(timer.view(playFrom(before, press('undo', at))), timer.view(playFrom(before, tick(at))));
  }
});

test('Undo works with the Pen off, and leaves the Pen and the Minutes Left alone', () => {
  const written = play(running(), penOn(MINUTE), stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE }), stroke(DOWN, { at: 3 * MINUTE }));
  const penOff = playFrom(written, press('light', 4 * MINUTE));
  assert.deepEqual(controls(penOff).buttons, showing('pause', ...dots(), 'undo', 'clear'), 'offered with the Pen off');

  const undone = playFrom(penOff, press('undo', 5 * MINUTE));
  assert.deepEqual(strokes(undone), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }]);
  assert.deepEqual(controls(undone).buttons, showing('pause', ...dots(), 'undo', 'clear'), 'the Pen stays off');
  assert.equal(minutesLeft(undone), 21, 'the Countdown keeps going');

  const penStillOn = playFrom(written, press('undo', 4 * MINUTE));
  assert.deepEqual(controls(penStillOn).buttons, showing('pause', ...dots('light'), 'undo', 'clear'), 'the Pen stays on');
  assert.equal(minutesLeft(penStillOn), 22);
});

test('Undo is ignored while a finger is on the Timer', () => {
  const written = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }));
  const writing = playFrom(written, stroke(DOWN, { at: 2000, hold: true }), press('undo', 2500));
  assert.deepEqual(strokes(writing), [
    { color: LIGHT, points: RIGHT_THEN_DOWN_INK },
    { color: LIGHT, points: DOWN_INK },
  ], 'while writing');
  const holding = playFrom(written, press('light', 2000), touchStart(400, 600, 3000), press('undo', 3050));
  assert.deepEqual(strokes(holding), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }], 'with the Pen off');
});

test('Clear removes all the Ink at once, and is offered only while there is a Stroke, as the last button', () => {
  assert.deepEqual(controls(play(penOn())).buttons, showing(...dots('light')), 'nothing to clear yet');
  const written = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }));
  assert.deepEqual(controls(written).buttons, showing(...dots('light'), 'undo', 'clear'));

  const cleared = playFrom(written, press('clear', 3000));
  assert.deepEqual(strokes(cleared), []);
  assert.ok(!controls(cleared).buttons.includes('clear'), 'not offered once the Ink is gone');
});

test('Undo right after a Clear brings all the cleared Ink back, in order and with its colors', () => {
  const written = play(
    tap(0),
    press('red', 200),
    stroke(RIGHT_THEN_DOWN, { at: 1000 }),
    press('gray', 2000),
    stroke(DOWN, { at: 3000 }),
    stroke(LEFT, { at: 4000 }),
  );
  const cleared = playFrom(written, press('clear', 5000));
  assert.deepEqual(controls(cleared).buttons, showing(...dots('gray'), 'undo'), 'Undo is offered for the cleared Ink');

  const restored = playFrom(cleared, press('undo', 6000));
  assert.deepEqual(strokes(restored), [
    { color: RED, points: RIGHT_THEN_DOWN_INK },
    { color: GRAY, points: DOWN_INK },
    { color: GRAY, points: LEFT_INK },
  ]);
  assert.deepEqual(controls(restored).buttons, showing(...dots('gray'), 'undo', 'clear'));
  assert.deepEqual(strokes(playFrom(restored, press('undo', 7000))), [
    { color: RED, points: RIGHT_THEN_DOWN_INK },
    { color: GRAY, points: DOWN_INK },
  ], 'and Undo goes back to removing one Stroke at a time');

  const clearedTwice = playFrom(restored, press('clear', 7000), press('undo', 8000));
  assert.equal(strokes(clearedTwice).length, 3, 'a second Clear sets the same Ink aside again');
});

test('after a Clear and then a new Stroke, Undo removes that Stroke and then has nothing left', () => {
  const cleared = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }), press('clear', 3000));
  const fresh = playFrom(cleared, stroke(LEFT, { at: 4000 }));
  const undone = playFrom(fresh, press('undo', 5000));
  assert.deepEqual(strokes(undone), []);
  assert.deepEqual(controls(undone).buttons, showing(...dots('light')), 'the cleared Ink is gone for good');
  assert.deepEqual(strokes(playFrom(undone, press('undo', 6000))), []);

  const writing = playFrom(cleared, stroke(LEFT, { at: 4000, hold: true }), { type: 'touchCancel', at: 4500 });
  assert.equal(strokes(playFrom(writing, press('undo', 5000))).length, 2, 'only a finished Stroke forgets it');
});

test('Clear leaves the Pen on in the same color, and the Pen off when it was off', () => {
  const written = play(tap(0), press('red', 200), stroke(RIGHT_THEN_DOWN, { at: 1000 }));
  const cleared = playFrom(written, press('clear', 2000));
  assert.deepEqual(controls(cleared).buttons, showing(...dots('red'), 'undo'));
  assert.deepEqual(strokes(playFrom(cleared, stroke(DOWN, { at: 3000 }))), [{ color: RED, points: DOWN_INK }], 'ready to write again');
  assert.deepEqual(controls(playFrom(written, press('red', 2000), press('clear', 3000))).buttons, showing(...dots(), 'undo'));
});

test('Clear with no Strokes changes nothing, so the Ink set aside stays recoverable', () => {
  const cleared = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), press('clear', 2000));
  const restored = playFrom(cleared, press('clear', 3000), press('undo', 4000));
  assert.deepEqual(strokes(restored), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }]);
  const holding = playFrom(cleared, press('undo', 3000), touchStart(400, 600, 4000), press('clear', 4050));
  assert.deepEqual(strokes(holding), [
    { color: LIGHT, points: RIGHT_THEN_DOWN_INK },
    { color: LIGHT, points: [{ x: -10 / IPAD, y: 10 / IPAD }] }, // the Stroke the finger is drawing
  ], 'and Clear is ignored while a finger is on the Timer');
});

// --- The Pen with Countdowns, Paused and Finished ---

// A 25-minute Countdown with the Pen turned on in light a minute in, the Controls showing.
const runningWithPen = () => [running(), penOn(MINUTE)];
// The same Countdown once it has reached 0.
const finishedWithPen = () => [runningWithPen(), tick(ENDS_AT)];

test('with the Pen on, reaching Finished leaves the Controls showing and the Pen on', () => {
  assert.deepEqual(controls(play(runningWithPen())), { shown: true, buttons: showing('pause', ...dots('light')) });
  const finishedTimer = play(finishedWithPen());
  assert.equal(finished(finishedTimer), true);
  assert.deepEqual(controls(finishedTimer), { shown: true, buttons: showing(...dots('light')) });
});

test('with the Pen on, a touch that would be a Tap while Finished leaves a dot and the 0 pulsing, the Controls and the Pen as they were', () => {
  const dotted = play(finishedWithPen(), stroke(DOT, { at: ENDS_AT + MINUTE }));
  assert.equal(finished(dotted), true);
  assert.equal(minutesLeft(dotted), 0);
  assert.deepEqual(controls(dotted), { shown: true, buttons: showing(...dots('light'), 'undo', 'clear') });
  assert.deepEqual(strokes(dotted), [{ color: LIGHT, points: DOT_INK }]);
  const touchedAgain = playFrom(dotted, tap(ENDS_AT + 2 * MINUTE));
  assert.equal(finished(touchedAgain), true, 'a touch that would be a Tap with the Pen off leaves it Finished');
  assert.equal(strokes(touchedAgain).length, 2, 'and is Ink too');
});

test('with the Pen on, a Stroke while Finished adds Ink and leaves the 0 pulsing', () => {
  const upward = [[410, 918], [410, 590], [410, 262]]; // would set a lot of minutes with the Pen off
  const writing = play(finishedWithPen(), stroke(upward, { at: ENDS_AT + MINUTE, hold: true }));
  assert.equal(finished(writing), true, 'while writing');
  assert.equal(minutesLeft(writing), 0);
  const written = play(finishedWithPen(), stroke(upward, { at: ENDS_AT + MINUTE }));
  assert.equal(finished(written), true);
  assert.equal(minutesLeft(written), 0);
  assert.deepEqual(strokes(written), [{ color: LIGHT, points: [{ x: 0, y: 0.4 }, { x: 0, y: 0 }, { x: 0, y: -0.4 }] }]);
  assert.equal(finished(timer.step(written, tick(ENDS_AT + 60 * MINUTE))), true, 'only a Tap clears it');
});

test('with the Pen on, ending Finished takes two steps: the ringed dot or the Controls Button, then a Tap or a Drag', () => {
  const at = ENDS_AT + MINUTE;
  for (const [label, penOff] of [
    ['the ringed dot', press('light', at)],
    ['the Controls Button', press('controls', at)],
  ]) {
    const stillFinished = play(finishedWithPen(), penOff);
    assert.equal(finished(stillFinished), true, `${label} turns the Pen off and leaves the 0 pulsing`);
    assert.equal(hint(stillFinished), HINT, `${label}: the Hint is back`);

    const quiet = playFrom(stillFinished, tap(at + 1000));
    assert.equal(finished(quiet), false, `${label}, then a Tap stops the pulsing`);
    assert.equal(minutesLeft(quiet), 0);

    const restarted = playFrom(stillFinished, drag({ toY: TWENTY_FIVE, at: at + 1000 }));
    assert.equal(minutesLeft(restarted), 25, `${label}, then a Drag starts the next Countdown`);
    assert.equal(finished(restarted), false);
    assert.deepEqual(strokes(restarted), [], 'and no Ink was laid down on the way');
  }
});

test('starting, Pausing, Resuming, canceling and Finishing a Countdown all leave the Ink alone', () => {
  const inkOf = (state) => timer.view(state).ink;
  const writtenInk = { width: 0.0084, strokes: [{ color: RED, points: RIGHT_THEN_DOWN_INK }, { color: RED, points: DOWN_INK }] };
  const written = play(tap(0), press('red', 200), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }), press('red', 3000));
  assert.deepEqual(inkOf(written), writtenInk);

  // Each step, and what the Timer shows after it: [Minutes Left, Paused, Finished].
  const steps = [
    ['started', drag({ toY: TWENTY_FIVE, at: MINUTE }), [25, false, false]], // ends at 26 minutes + 120 ms
    ['Paused', press('pause', 5 * MINUTE), [22, true, false]],
    ['Resumed', press('resume', 6 * MINUTE), [22, false, false]],
    ['canceled', drag({ fromY: 300, toY: 900, at: 7 * MINUTE }), [0, false, false]],
    ['started again', drag({ toY: TWENTY_FIVE, at: 8 * MINUTE }), [25, false, false]], // ends at 33 minutes + 120 ms
    ['Finished', tick(34 * MINUTE), [0, false, true]],
    ['cleared', tap(35 * MINUTE), [0, false, false]],
  ];
  let state = written;
  for (const [label, inputs, shows] of steps) {
    state = playFrom(state, inputs);
    assert.deepEqual([minutesLeft(state), paused(state), finished(state)], shows, label);
    assert.deepEqual(inkOf(state), writtenInk, label);
  }
});

test('in every state the Controls hold the Controls Button, Pause/Resume, the color dots, Undo and Clear, in that order, each only when useful', () => {
  // How each state is reached, with the Controls showing: the Timer first, then the Pen (which
  // shows the Controls) and the Ink, then Pause or Finished.
  const countdown = { idle: [], running: running(), paused: running(), finished: running() };
  const ending = { idle: [], running: [], paused: press('pause', 5 * MINUTE), finished: tick(ENDS_AT) };
  const inkFor = {
    none: [],
    strokes: stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE }),
    'set aside': [stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE }), press('clear', 3 * MINUTE)],
  };
  const reach = (timerState, pen, ink) => [
    countdown[timerState],
    ink === 'none' && pen === 'off' ? press('controls', MINUTE) : penOn(MINUTE),
    inkFor[ink],
    pen === 'off' && ink !== 'none' ? press('light', 4 * MINUTE) : [],
    ending[timerState],
  ];
  // The buttons expected, by name; `light*` is the light dot, ringed.
  const table = [
    ['idle', 'off', 'none', 'controls light red gray'],
    ['idle', 'off', 'strokes', 'controls light red gray undo clear'],
    ['idle', 'off', 'set aside', 'controls light red gray undo'],
    ['idle', 'on', 'none', 'controls light* red gray'],
    ['idle', 'on', 'strokes', 'controls light* red gray undo clear'],
    ['idle', 'on', 'set aside', 'controls light* red gray undo'],
    ['running', 'off', 'none', 'controls pause light red gray'],
    ['running', 'off', 'strokes', 'controls pause light red gray undo clear'],
    ['running', 'off', 'set aside', 'controls pause light red gray undo'],
    ['running', 'on', 'none', 'controls pause light* red gray'],
    ['running', 'on', 'strokes', 'controls pause light* red gray undo clear'],
    ['running', 'on', 'set aside', 'controls pause light* red gray undo'],
    ['paused', 'off', 'none', 'controls resume light red gray'],
    ['paused', 'off', 'strokes', 'controls resume light red gray undo clear'],
    ['paused', 'off', 'set aside', 'controls resume light red gray undo'],
    ['paused', 'on', 'none', 'controls resume light* red gray'],
    ['paused', 'on', 'strokes', 'controls resume light* red gray undo clear'],
    ['paused', 'on', 'set aside', 'controls resume light* red gray undo'],
    ['finished', 'off', 'none', 'controls light red gray'],
    ['finished', 'off', 'strokes', 'controls light red gray undo clear'],
    ['finished', 'off', 'set aside', 'controls light red gray undo'],
    ['finished', 'on', 'none', 'controls light* red gray'],
    ['finished', 'on', 'strokes', 'controls light* red gray undo clear'],
    ['finished', 'on', 'set aside', 'controls light* red gray undo'],
  ];
  const named = (button) => (typeof button === 'string' ? button : `${button.name}${button.selected ? '*' : ''}`);
  for (const [timerState, pen, ink, expected] of table) {
    const buttons = controls(play(reach(timerState, pen, ink))).buttons.map(named).join(' ');
    assert.equal(buttons, expected, `${timerState}, Pen ${pen}, Ink ${ink}`);
  }
});

test('with the Pen off again, a Drag while Finished still starts a new Countdown', () => {
  const finishedAfterPen = play(running(), penOn(MINUTE), press('light', 2 * MINUTE), tick(ENDS_AT));
  const restarted = playFrom(finishedAfterPen, drag({ toY: TWENTY_FIVE, at: ENDS_AT + MINUTE }));
  assert.equal(finished(restarted), false);
  assert.equal(minutesLeft(restarted), 25);
  assert.equal(minutesLeft(timer.step(restarted, tick(ENDS_AT + MINUTE + 120 + 5 * MINUTE))), 20);
});

// --- The Minutes Left shrink while writing ---

const small = (state) => timer.view(state).small;

test('a new Timer shows the Minutes Left at the usual size, during a Countdown too', () => {
  assert.equal(small(timer.initialState()), false);
  assert.equal(small(play(running())), false);
  assert.equal(small(play(running(), tap(MINUTE))), false, 'showing the Controls changes nothing');
});

test('tapping a color dot makes the Minutes Left small straight away, and the ringed dot with no Ink makes them big again', () => {
  assert.equal(small(play(penOn())), true, 'before any Stroke');
  assert.equal(small(play(running(), penOn(MINUTE))), true, 'during a Countdown too');
  assert.equal(small(play(penOn(), press('red', 500))), true, 'switching color keeps them small');
  assert.equal(small(play(penOn(), press('light', 500))), false);
});

test('after a Stroke, turning the Pen off leaves the Minutes Left small while the Ink is showing', () => {
  assert.equal(small(play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), press('light', 2000))), true);
  const canceled = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000, hold: true }), { type: 'touchCancel', at: 1500 });
  assert.equal(small(playFrom(canceled, press('light', 2000))), false, 'a dropped Stroke leaves no Ink');
});

test('Clear with the Pen on leaves the Minutes Left small, and with the Pen off makes them big', () => {
  const written = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }));
  assert.equal(small(playFrom(written, press('clear', 2000))), true, 'the Pen is still on');
  assert.equal(small(playFrom(written, press('clear', 2000), press('light', 3000))), false, 'Clear, then the Pen off');
  assert.equal(small(playFrom(written, press('light', 2000), press('clear', 3000))), false, 'the Pen off, then Clear');
});

test('Undo of the last Stroke with the Pen off makes the Minutes Left big, and Undo after a Clear makes them small again', () => {
  const written = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }), press('light', 3000));
  const once = playFrom(written, press('undo', 4000));
  assert.equal(small(once), true, 'a Stroke is still showing');
  assert.equal(small(playFrom(once, press('undo', 5000))), false);

  const cleared = playFrom(written, press('clear', 4000));
  assert.equal(small(cleared), false, 'Ink set aside by a Clear is not showing');
  assert.equal(small(playFrom(cleared, press('undo', 5000))), true, 'it is showing again');
});

test('Paused and Finished are reported the same whether the Minutes Left are small or not', () => {
  const pausedSmall = play(runningWithPen(), press('pause', 5 * MINUTE));
  assert.deepEqual([small(pausedSmall), paused(pausedSmall), finished(pausedSmall)], [true, true, false]);
  const pausedBig = play(running(), press('pause', 5 * MINUTE));
  assert.deepEqual([small(pausedBig), paused(pausedBig), finished(pausedBig)], [false, true, false]);
  const finishedSmall = play(finishedWithPen());
  assert.deepEqual([small(finishedSmall), paused(finishedSmall), finished(finishedSmall)], [true, false, true]);
  const finishedBig = play(running(), tick(ENDS_AT));
  assert.deepEqual([small(finishedBig), paused(finishedBig), finished(finishedBig)], [false, false, true]);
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
  assert.deepEqual(buttonsOnceShown(reopened, 5 * 24 * 60 * MINUTE), showing('resume', ...dots()));
});

test('a finger that was down when the app closed is forgotten', () => {
  const holding = play(running(), touchStart(400, 600, MINUTE), touchMove(400, 200, MINUTE + 50));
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

test('Ink comes back after restoring, with its colors and points, and Undo still removes it one Stroke at a time', () => {
  const written = play(tap(0), press('red', 200), stroke(RIGHT_THEN_DOWN, { at: 1000 }), press('gray', 2000), stroke(DOWN, { at: 3000 }));
  const reopened = reopen(written, 10 * MINUTE);
  assert.deepEqual(strokes(reopened), [
    { color: RED, points: RIGHT_THEN_DOWN_INK },
    { color: GRAY, points: DOWN_INK },
  ]);
  const once = timer.step(reopened, press('undo', 11 * MINUTE));
  assert.deepEqual(strokes(once), [{ color: RED, points: RIGHT_THEN_DOWN_INK }]);
  assert.deepEqual(strokes(timer.step(once, press('undo', 12 * MINUTE))), []);
});

test('dots, one-point Strokes, come back after restoring, and Undo removes them like any other Stroke', () => {
  const written = play(tap(0), press('red', 200), stroke(DOT, { at: 1000 }), stroke(RIGHT_THEN_DOWN, { at: 2000 }));
  const reopened = reopen(written, 10 * MINUTE);
  assert.deepEqual(strokes(reopened), [
    { color: RED, points: DOT_INK },
    { color: RED, points: RIGHT_THEN_DOWN_INK },
  ]);
  const savedDot = { endsAt: null, pausedLeft: null, controlsShown: false, strokes: [{ color: 'gray', points: [{ x: 0.2, y: -0.1 }] }], setAside: null };
  assert.deepEqual(strokes(timer.restore(savedDot, 0)), [{ color: GRAY, points: [{ x: 0.2, y: -0.1 }] }], 'a saved dot on its own');
  assert.deepEqual(strokes(timer.step(timer.step(reopened, press('undo', 11 * MINUTE)), press('undo', 12 * MINUTE))), []);
});

test('invalid saved Ink restores as no Ink, and the Countdown is still restored', () => {
  const countdown = { endsAt: ENDS_AT, pausedLeft: null, controlsShown: false }; // a 25-minute Countdown
  const good = { color: 'light', points: [{ x: 0, y: 0 }, { x: 0.1, y: 0 }] };
  for (const ink of [
    {}, // saved before Ink existed
    { strokes: 'lots', setAside: null },
    { strokes: [good], setAside: 'some' },
    { strokes: [null], setAside: null },
    { strokes: [{ ...good, color: 'purple' }], setAside: null },
    { strokes: [{ ...good, color: 'toString' }], setAside: null },
    { strokes: [{ color: 'light' }], setAside: null },
    { strokes: [{ color: 'light', points: [] }], setAside: null },
    { strokes: [{ color: 'light', points: [{ x: 0, y: 'up' }] }], setAside: null },
    { strokes: [{ color: 'light', points: [null] }], setAside: null },
    { strokes: [good], setAside: [{ ...good, points: 'none' }] },
    { strokes: [], setAside: [] }, // a Clear never sets aside nothing
    { strokes: [good], setAside: [good] }, // a new Stroke forgets the Ink set aside
  ]) {
    const reopened = timer.restore({ ...countdown, ...ink }, 10 * MINUTE);
    assert.deepEqual(strokes(reopened), [], `for ${JSON.stringify(ink)}`);
    assert.deepEqual(buttonsOnceShown(reopened, 10 * MINUTE), showing('pause', ...dots()), `nothing to undo for ${JSON.stringify(ink)}`);
    assert.equal(minutesLeft(reopened), 16, `for ${JSON.stringify(ink)}`); // 15m 120ms left
  }
});

test('an invalid Countdown or Paused value restores as a fresh Timer, and valid Ink is kept', () => {
  const ink = saved(play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }), press('undo', 3000), press('clear', 4000)));
  for (const timerFields of [
    { endsAt: 'soon' },
    { pausedLeft: -3 },
    { endsAt: 200 * MINUTE },
    { endsAt: 20 * MINUTE, pausedLeft: MINUTE },
    { controlsShown: 'yes' },
  ]) {
    const reopened = timer.restore({ ...ink, ...timerFields }, 10 * MINUTE);
    const view = timer.view(reopened);
    assert.equal(view.minutesLeft, 0, `for ${JSON.stringify(timerFields)}`);
    assert.equal(view.paused, false, `for ${JSON.stringify(timerFields)}`);
    assert.equal(view.finished, false, `for ${JSON.stringify(timerFields)}`);
    assert.deepEqual(buttonsOnceShown(reopened, 10 * MINUTE), showing(...dots(), 'undo'), `for ${JSON.stringify(timerFields)}`);
    assert.deepEqual(strokes(timer.step(reopened, press('undo', 11 * MINUTE))), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }], `for ${JSON.stringify(timerFields)}`);
  }
});

test('after the app reopens, the Minutes Left are small exactly when saved Ink came back', () => {
  assert.equal(small(reopen(play(penOn()), 10 * MINUTE)), false, 'the Pen is off, and there is no Ink');
  assert.equal(small(reopen(play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 })), 10 * MINUTE)), true);
  const cleared = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), press('clear', 2000));
  assert.equal(small(reopen(cleared, 10 * MINUTE)), false, 'Ink set aside by a Clear is not showing');
});

test('the Pen is off after the app reopens, even with the Controls showing, and a Stroke in progress when it closed is gone', () => {
  const writing = play(tap(0), press('red', 200), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000, hold: true }));
  const reopened = reopen(writing, 10 * MINUTE);
  assert.deepEqual(strokes(reopened), [{ color: RED, points: RIGHT_THEN_DOWN_INK }]);
  assert.deepEqual(controls(reopened), { shown: true, buttons: showing(...dots(), 'undo', 'clear') }, 'no dot is ringed');
  const dragged = playFrom(reopened, drag({ toY: TWENTY_FIVE, at: 11 * MINUTE }));
  assert.equal(minutesLeft(dragged), 25, 'a Drag sets the time again');
  assert.equal(strokes(dragged).length, 1);
});

test('what is saved changes once per Stroke, when it is finished, not while it is drawn', () => {
  const ready = play(penOn());
  const drawing = playFrom(ready, stroke([[410, 590], [492, 590], [492, 672], [574, 672]], { hold: true }));
  assert.deepEqual(timer.saveable(drawing), timer.saveable(ready));
  const finished = timer.step(drawing, touchEnd(574, 672, 1500));
  assert.notDeepEqual(timer.saveable(finished), timer.saveable(ready));
});

test('Ink set aside by a Clear before the app closed can still be brought back by Undo', () => {
  const cleared = play(penOn(), stroke(RIGHT_THEN_DOWN, { at: 1000 }), stroke(DOWN, { at: 2000 }), press('clear', 3000));
  const reopened = reopen(cleared, 10 * MINUTE);
  assert.deepEqual(strokes(reopened), []);
  assert.deepEqual(controls(reopened).buttons, showing(...dots(), 'undo'));
  assert.deepEqual(strokes(timer.step(reopened, press('undo', 11 * MINUTE))), [
    { color: LIGHT, points: RIGHT_THEN_DOWN_INK },
    { color: LIGHT, points: DOWN_INK },
  ]);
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

// --- Time Left ---

const timeLeft = (state) => timer.view(state).timeLeft;

test('during a Countdown a Tap shows the Time Left as MM:SS, seconds rounded up, and another Tap hides it again', () => {
  // running() ends at ENDS_AT; tap(at) lifts at at + 120.
  assert.equal(timeLeft(play(running())), null, 'the Controls are hidden by default');
  const shown = play(running(), tap(MINUTE)); // lifts at MINUTE + 120: exactly 24 minutes left
  assert.equal(timeLeft(shown), '24:00');
  assert.equal(timeLeft(playFrom(shown, tick(ENDS_AT - 14 * MINUTE - 37_400))), '14:38', '14m 37.4s left');
  assert.equal(timeLeft(playFrom(shown, tick(ENDS_AT - 14 * MINUTE - 37_000))), '14:37');
  assert.equal(timeLeft(playFrom(shown, tap(2 * MINUTE))), null, 'another Tap hides it');
  assert.equal(minutesLeft(playFrom(shown, tap(2 * MINUTE))), 23);
});

test('while Paused with the Controls showing, the frozen time left shows as MM:SS and does not change', () => {
  const pausedAt = ENDS_AT - 19 * MINUTE - 29_600; // 19m 29.6s left
  const pausedTimer = play(running(), tap(MINUTE), press('pause', pausedAt));
  assert.equal(timeLeft(pausedTimer), '19:30');
  assert.equal(timeLeft(playFrom(pausedTimer, tick(pausedAt + 30 * MINUTE))), '19:30', 'frozen');
  assert.equal(paused(pausedTimer), true, 'dimmed as usual');
  assert.equal(timeLeft(playFrom(pausedTimer, tap(pausedAt + MINUTE))), null, 'hiding the Controls hides the Time Left');
  assert.equal(minutesLeft(playFrom(pausedTimer, tap(pausedAt + MINUTE))), 20);
});

test('at an idle 0 with the Controls showing, the Timer still shows 0 and no Time Left', () => {
  const shown = play(tap(0));
  assert.equal(controls(shown).shown, true);
  assert.equal(timeLeft(shown), null);
  assert.equal(minutesLeft(shown), 0);
});

test('a Drag with the Controls showing shows the number being set as MM:00, and the Countdown starts at exactly that', () => {
  const shown = [tap(0)]; // lifts at 120
  assert.equal(timeLeft(play(shown, drag({ toY: TWENTY_FIVE, at: MINUTE, hold: true }))), '25:00');
  const started = play(shown, drag({ toY: TWENTY_FIVE, at: MINUTE })); // let go at MINUTE + 120
  assert.equal(timeLeft(started), '25:00');
  assert.equal(timeLeft(playFrom(started, tick(MINUTE + 120 + 1_000))), '24:59');

  // During a Countdown it starts from the Minutes Left: 24 at 1m 30s into a 25-minute Countdown.
  const tenMore = 0.4 * IPAD * (10 / 25);
  const dragging = play(running(), tap(MINUTE), drag({ fromY: 600, toY: 600 - tenMore, at: 90_000, hold: true }));
  assert.equal(timeLeft(dragging), '34:00');
  assert.equal(timeLeft(play(shown, drag({ fromY: 300, toY: 900, at: MINUTE, hold: true }))), '00:00', 'dragging down to 0');
});

test('the Time Left always has two digits on each side, from 00:01 up to 99:00', () => {
  const shown = play(running(), tap(MINUTE));
  assert.equal(timeLeft(playFrom(shown, tick(ENDS_AT - 9 * MINUTE - 5_000))), '09:05');
  assert.equal(timeLeft(playFrom(shown, tick(ENDS_AT - 400))), '00:01');
  const ninetyNine = play(tap(0), drag({ fromY: 600, toY: -5000, at: MINUTE }));
  assert.equal(timeLeft(ninetyNine), '99:00');
});

test('the Time Left never disagrees with the Minutes Left on the minute', () => {
  const started = play(tap(0), drag({ toY: TWENTY_FIVE, at: 200 })); // let go at 320
  const nearlyTwentyFive = playFrom(started, tick(920)); // 24m 59.4s left
  assert.equal(timeLeft(nearlyTwentyFive), '25:00');
  assert.equal(minutesLeft(nearlyTwentyFive), 25);
  const justUnder = playFrom(started, tick(320 + MINUTE + 400)); // 23m 59.6s left
  assert.equal(timeLeft(justUnder), '24:00');
  assert.equal(minutesLeft(justUnder), 24);
});

test('reaching Finished with the Controls showing leaves them showing, but the Time Left goes, leaving the pulsing 0', () => {
  const finishedTimer = play(running(), tap(MINUTE), tick(ENDS_AT));
  assert.equal(controls(finishedTimer).shown, true);
  assert.equal(timeLeft(finishedTimer), null);
  assert.equal(timeLeft(play(running(), tick(ENDS_AT), press('controls', ENDS_AT + MINUTE))), null, 'nor when they are shown while Finished');
  assert.equal(minutesLeft(finishedTimer), 0);
  assert.equal(finished(finishedTimer), true);
  assert.equal(timeLeft(playFrom(finishedTimer, tap(ENDS_AT + MINUTE))), null, 'a Tap only clears Finished');
});

test('with the Pen on the Pen Label takes the place of the Time Left, which comes back with the Pen off', () => {
  const penOnRunning = play(running(), penOn(MINUTE)); // the Controls show from MINUTE + 120
  assert.equal(timeLeft(penOnRunning), null);
  assert.equal(penLabel(penOnRunning), PEN_LABEL);
  assert.equal(small(penOnRunning), true);
  assert.equal(small(play(running(), tap(MINUTE))), false, 'the Minutes Left are big with the Pen off and no Ink');

  const written = playFrom(penOnRunning, stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE }));
  assert.equal(timeLeft(written), null, 'not while writing either');
  assert.deepEqual(strokes(written), [{ color: LIGHT, points: RIGHT_THEN_DOWN_INK }]);
  assert.deepEqual(controls(written).buttons, showing('pause', ...dots('light'), 'undo', 'clear'));

  const penOffWithInk = playFrom(written, press('light', 3 * MINUTE));
  assert.equal(timeLeft(penOffWithInk), '22:01', 'the ringed dot brings the Time Left back'); // 22m 0.12s left
  assert.equal(penLabel(penOffWithInk), null);
  assert.equal(small(penOffWithInk), true, 'Ink showing keeps the Minutes Left small');
});

// --- The Pen Label ---

const PEN_LABEL = 'Inking';
const penLabel = (state) => timer.view(state).penLabel;
// The top line holds at most one thing: the Pen Label, the Time Left or the Hint.
const topLine = (state) => {
  const { penLabel, timeLeft, hint } = timer.view(state);
  const shown = [penLabel, timeLeft, hint].filter((text) => text !== null);
  assert.ok(shown.length <= 1, `the top line asks for one thing at most, not ${shown.join(' and ')}`);
  return shown[0] ?? null;
};

test('a new Timer has no Pen Label, and the Pen Label shows "Inking" while the Pen is on, idle, running, Paused or Finished', () => {
  assert.equal(penLabel(timer.initialState()), null);
  assert.equal(topLine(play(penOn())), PEN_LABEL, 'idle at 0: in place of the Hint');
  assert.equal(topLine(play(runningWithPen())), PEN_LABEL, 'during a Countdown: in place of the Time Left');
  assert.equal(topLine(play(running(), press('controls', MINUTE), press('pause', 2 * MINUTE), press('red', 3 * MINUTE))), PEN_LABEL, 'while Paused');
  assert.equal(topLine(play(finishedWithPen())), PEN_LABEL, 'while Finished');
});

test('the Pen Label stays while writing, from finger down to lift, and through Undo and Clear', () => {
  const pen = play(runningWithPen());
  assert.equal(topLine(playFrom(pen, touchStart(410, 590, 2 * MINUTE))), PEN_LABEL, 'finger down');
  assert.equal(topLine(playFrom(pen, stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE, hold: true }))), PEN_LABEL, 'mid-Stroke');
  const written = playFrom(pen, stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE }), stroke(DOT, { at: 3 * MINUTE }));
  assert.equal(topLine(written), PEN_LABEL, 'after Strokes and dots');
  assert.equal(topLine(playFrom(written, press('undo', 4 * MINUTE), press('clear', 5 * MINUTE))), PEN_LABEL, 'after Undo and Clear');
});

test('the Pen Label goes the moment the Pen turns off, by the ringed dot or the Controls Button', () => {
  const pen = play(runningWithPen()); // ends at ENDS_AT
  assert.equal(topLine(playFrom(pen, press('light', 2 * MINUTE))), '23:01', 'the ringed dot: the Time Left comes back'); // 23m 0.12s left, seconds rounded up
  assert.equal(topLine(playFrom(pen, press('controls', 2 * MINUTE))), null, 'the Controls Button: the Controls are hidden, so no Time Left');
  const paused = play(running(), press('controls', MINUTE), press('pause', 5 * MINUTE + 120), press('gray', 6 * MINUTE));
  assert.equal(topLine(playFrom(paused, press('gray', 7 * MINUTE))), '20:00', 'while Paused the frozen Time Left comes back');
  assert.equal(topLine(play(penOn(), press('light', 500))), HINT, 'at 0 the Hint comes back');
  const finishedPen = play(finishedWithPen());
  assert.equal(topLine(playFrom(finishedPen, press('light', ENDS_AT + MINUTE))), HINT, 'Finished: the Hint, never the Time Left');
  assert.equal(topLine(playFrom(finishedPen, press('controls', ENDS_AT + MINUTE))), HINT);
});

test('the Pen Label is gone after the app reopens, because the Pen starts off', () => {
  const reopened = reopen(play(runningWithPen()), 2 * MINUTE);
  assert.equal(penLabel(reopened), null);
  assert.equal(topLine(reopened), '23:01', 'the Controls still show, so the Time Left is back'); // 23m 0.12s left, seconds rounded up
});

test('a tick keeps every part of what gets saved exactly as it was, so the shell can find changes by identity', () => {
  const written = play(running(), penOn(MINUTE), stroke(RIGHT_THEN_DOWN, { at: 2 * MINUTE }));
  const before = timer.saveable(written);
  const after = timer.saveable(playFrom(written, tick(3 * MINUTE), tick(3 * MINUTE + 250)));
  for (const key of Object.keys(before)) assert.ok(Object.is(before[key], after[key]), key);
});

test('while the Time Left shows, the Minutes Left still show the whole number of minutes beside it', () => {
  const shown = play(running(), tap(MINUTE));
  const at23m37 = playFrom(shown, tick(ENDS_AT - 23 * MINUTE - 37_000));
  assert.equal(timeLeft(at23m37), '23:37');
  assert.equal(minutesLeft(at23m37), 24);
  const started = play(tap(0), drag({ toY: TWENTY_FIVE, at: 200 })); // let go at 320
  const at24m59 = playFrom(started, tick(1_320)); // 24m 59s left
  assert.equal(timeLeft(at24m59), '24:59');
  assert.equal(minutesLeft(at24m59), 25);
});

// --- Hint ---

const HINT = 'Swipe up to set timer';
const hint = (state) => timer.view(state).hint;

test('a new Timer shows the hint, and so does a Countdown that reaches 0, but not before', () => {
  assert.equal(hint(timer.initialState()), HINT);
  assert.equal(hint(play(running())), null);
  assert.equal(hint(play(running(), tick(ENDS_AT - 1))), null, 'the Minutes Left show 1');
  assert.equal(hint(play(running(), tick(ENDS_AT))), HINT, 'Finished');
});

test('a touch at 0 keeps the hint until it becomes a Drag, which hides it at once, even back at 0, until it lets go at 0', () => {
  const fingerDown = play(touchStart(400, 600, 0));
  assert.equal(hint(fingerDown), HINT, 'still a Tap');
  const dragging = playFrom(fingerDown, touchMove(400, 588, 50)); // 12 px: a Drag that sets a minute
  assert.equal(hint(dragging), null);
  const backToZero = playFrom(dragging, touchMove(400, 600, 100));
  assert.equal(minutesLeft(backToZero), 0);
  assert.equal(hint(backToZero), null, 'not mid-Drag');
  assert.equal(hint(playFrom(backToZero, touchEnd(400, 600, 150))), HINT, 'letting go at 0 starts nothing');
  assert.equal(hint(play(drag({ toY: TWENTY_FIVE }))), null, 'a Drag that starts a Countdown leaves no hint');

  const canceled = play(running(), drag({ fromY: 300, toY: 900, at: MINUTE }));
  assert.equal(hint(canceled), HINT, 'letting go at 0 cancels the Countdown');
  const finishedThenDragging = play(running(), tick(ENDS_AT), touchStart(400, 600, ENDS_AT + MINUTE), touchMove(400, 620, ENDS_AT + MINUTE + 50));
  assert.equal(hint(finishedThenDragging), null, 'a Drag while Finished hides it too');
});

test('no hint at 0 while the Pen is on, and it comes back when the ringed dot turns the Pen off', () => {
  assert.equal(hint(play(penOn())), null);
  assert.equal(hint(play(penOn(), press('light', 500))), HINT);
  const finishedWithPenOn = play(running(), penOn(MINUTE), tick(ENDS_AT));
  assert.equal(finished(finishedWithPenOn), true);
  assert.equal(hint(finishedWithPenOn), null, 'not while Finished with the Pen on either');
});

test('a Tap that clears Finished keeps the hint, and showing or hiding the Controls at 0 never changes it', () => {
  const cleared = play(running(), tick(ENDS_AT), tap(ENDS_AT + MINUTE));
  assert.equal(finished(cleared), false);
  assert.equal(hint(cleared), HINT);
  assert.equal(hint(play(tap(0))), HINT, 'Controls showing');
  assert.equal(hint(play(tap(0), tap(MINUTE))), HINT, 'Controls hidden again');
});

test('no hint during a Countdown or while Paused, not even in its last second', () => {
  assert.equal(hint(play(running(), tap(MINUTE))), null);
  assert.equal(hint(play(running(), tick(ENDS_AT - 400))), null, 'the Minutes Left still show 1');
  const pausedTimer = play(running(), press('pause', ENDS_AT - 400));
  assert.equal(minutesLeft(pausedTimer), 1);
  assert.equal(hint(pausedTimer), null);
});

test('a Timer restored at 0, idle or Finished, shows the hint', () => {
  const at = 10 * MINUTE;
  assert.equal(hint(timer.restore(null, at)), HINT, 'nothing saved: the first run');
  assert.equal(hint(timer.restore(timer.saveable(play(tap(0))), at)), HINT, 'idle');
  const ranOut = timer.restore(timer.saveable(play(running())), ENDS_AT + MINUTE);
  assert.equal(finished(ranOut), true);
  assert.equal(hint(ranOut), HINT, 'ran out while the app was closed');
  assert.equal(hint(timer.restore(timer.saveable(play(running())), MINUTE)), null, 'still counting');
});
