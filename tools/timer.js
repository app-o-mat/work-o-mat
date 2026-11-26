// The Timer Tool: a pure state machine. No DOM, no real clock, no storage.
// Every Tool exposes the same interface:
//   initialState()      -> plain, serializable state
//   step(state, input)  -> next state (input carries its own timestamp)
//   saveable(state)     -> the part of the state worth keeping (plain data; changes only when the Timer does)
//   restore(saved, now) -> state from what saveable() returned, caught up to `now`
//   view(state)         -> what the shell should draw

const MINUTE = 60_000;

// Dragging this fraction of the screen's shorter side sets this many minutes.
const DRAG_FRACTION = 0.4;
const DRAG_FRACTION_MINUTES = 25;
const MAX_MINUTES = 99;
// With the Pen off, a touch that moves less than this (in any direction) is a Tap; anything
// further is a Drag. With the Pen on there's no such split: every touch is a Stroke.
const TAP_LIMIT_PX = 10;
// A Stroke's width, in units of the screen's shorter side.
const STROKE_WIDTH = 0.0084; // about 7 px on an iPad
// A Stroke drops points closer than this to the last one it kept (also in shorter-side units),
// so saved Ink stays small. About 3 px on an iPad.
const MIN_POINT_SPACING = 0.004;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// State:
//   now     time of the latest input
//   endsAt  when the Countdown reaches 0, or null when the Timer is idle. It stays set
//           after that time passes (the Timer is Finished) until a Tap or Drag clears it.
//   pausedLeft  time left when the Countdown was Paused, or null when not Paused
//   touch   the finger currently down, or null. With the Pen off it's a Tap until it moves far
//           enough to be a Drag, and it remembers whether the Timer was running or Finished when
//           the finger went down. With the Pen on it holds the Stroke in progress, from its first point.
//   controlsShown  whether the Controls are showing (a Tap or the Controls Button shows or hides them)
//   penColor  the name of the Pen's color, or null while the Pen is off. It's only ever set while
//             the Controls are showing: hiding them turns the Pen off.
//   strokes  the finished Strokes, oldest first, each { color: name, points: [{ x, y }] }.
//            Points are relative to the screen's center, in units of its shorter side.
//   setAside  the Strokes the latest Clear set aside, which an Undo can bring back, or null

const isPenOn = (state) => state.penColor !== null;
// Finished: the Countdown has reached 0 and nobody has cleared it yet.
const isFinished = (state) => state.endsAt !== null && state.now >= state.endsAt;
const isRunning = (state) => state.endsAt !== null && !isFinished(state);
// With the Pen on, every touch lays down a Stroke; with it off, a Drag sets the Minutes Left.
// A Stroke never becomes a Drag, so the two never overlap.
const isWriting = (state) => Boolean(state.touch?.stroke);
const isSettingTime = (state) => Boolean(state.touch?.isDrag);
// What the Controls offer is exactly what a press can do.
const canClear = (state) => state.strokes.length > 0;
const canUndo = (state) => canClear(state) || state.setAside !== null;
// The Minutes Left shrink to the center square to make room for writing: while the Pen is on or
// any Ink is showing. Ink set aside by a Clear isn't showing, so it doesn't count.
const makesRoomForInk = (state) => isPenOn(state) || state.strokes.length > 0;

function minutesLeft(state) {
  if (isSettingTime(state)) return state.touch.minutes;
  if (state.pausedLeft !== null) return Math.ceil(state.pausedLeft / MINUTE);
  if (state.endsAt === null) return 0;
  return Math.max(0, Math.ceil((state.endsAt - state.now) / MINUTE));
}

// The time left as MM:SS, seconds rounded up so it never disagrees with the Minutes Left on the
// minute. Always two digits on each side, so its width never changes as it counts down.
function formatTimeLeft(ms) {
  const seconds = Math.ceil(ms / 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

// The Time Left shows small at the top, beside the Minutes Left, while the Controls are showing,
// unless the Pen Label has the top line.
function timeLeft(state) {
  if (!state.controlsShown || isPenOn(state)) return null;
  // While a Drag sets the time it shows whole minutes, so the format doesn't jump mid-gesture.
  if (isSettingTime(state)) return formatTimeLeft(state.touch.minutes * MINUTE);
  if (isRunning(state)) return formatTimeLeft(state.endsAt - state.now);
  if (state.pausedLeft !== null) return formatTimeLeft(state.pausedLeft);
  return null;
}

// The top line holds one thing at a time: the Pen Label, the Time Left or the Hint.

// While the Pen is on, the Pen Label says so at the top, so it's clear a touch will write. It
// takes the place of the Time Left, and goes the moment the Pen turns off.
const PEN_LABEL = 'Inking';
const penLabel = (state) => (isPenOn(state) ? PEN_LABEL : null);

// Whenever the Timer shows 0, the Hint at the top says how to set it. It goes the moment a touch
// becomes a Drag, and stays gone until that touch lifts. While the Pen is on every touch writes
// instead, so there's no Hint then: the Pen Label has the top line.
// The words say "Swipe" because that's the owner's wording for people; in code it's a Drag.
const HINT = 'Swipe up to set timer';
const showsHint = (state) => minutesLeft(state) === 0 && !isPenOn(state) && !state.touch?.isDrag;
const hint = (state) => (showsHint(state) ? HINT : null);

// Saved state is trusted only if it's something this Timer could have produced at `now`.
// The Countdown and the Ink are checked separately, so bad data in one doesn't lose the other.

// The Countdown: at most one of endsAt/pausedLeft, and never more than MAX_MINUTES left.
function isValidSavedCountdown(saved, now) {
  const { endsAt, pausedLeft, controlsShown } = saved;
  const longest = MAX_MINUTES * MINUTE;
  const validEnd = endsAt === null || (Number.isFinite(endsAt) && endsAt - now <= longest);
  const validPause = pausedLeft === null || (Number.isFinite(pausedLeft) && pausedLeft > 0 && pausedLeft <= longest);
  return validEnd && validPause && !(endsAt !== null && pausedLeft !== null) && typeof controlsShown === 'boolean';
}

// The Pen's colors, stored by name. The view gives the Controls and the Ink layer their CSS values.
const COLORS = {
  light: { value: '#c8d0db', label: 'Write in light' }, // the digit color
  red: { value: '#e8898a', label: 'Write in red' },
  gray: { value: '#7d8796', label: 'Write in gray' },
};

// The Ink: a list of Strokes, each in one of the Pen's colors with at least one point, and the
// Ink set aside by a Clear. A Clear never sets aside nothing, and a new Stroke forgets what it set
// aside, so set-aside Ink is either none or a non-empty list with no Strokes beside it.
const isObject = (value) => typeof value === 'object' && value !== null;
const isValidPoint = (point) => isObject(point) && Number.isFinite(point.x) && Number.isFinite(point.y);
const isValidStroke = (stroke) =>
  isObject(stroke) &&
  Object.hasOwn(COLORS, stroke.color) &&
  Array.isArray(stroke.points) &&
  stroke.points.length > 0 &&
  stroke.points.every(isValidPoint);
const isValidInk = (strokes) => Array.isArray(strokes) && strokes.every(isValidStroke);
function isValidSavedInk({ strokes, setAside }) {
  if (!isValidInk(strokes)) return false;
  return setAside === null || (isValidInk(setAside) && setAside.length > 0 && strokes.length === 0);
}

// The Controls' buttons for the Timer as it is now, in order. The Controls Button is always
// there: on its own while the Controls are hidden, and first among their buttons while they're
// showing. Its label says what a press does.
function buttonsFor(state) {
  const label = state.controlsShown ? 'Hide the Controls' : 'Show the Controls';
  const buttons = [{ name: 'controls', label }];
  if (!state.controlsShown) return buttons;
  if (isRunning(state)) buttons.push('pause');
  if (state.pausedLeft !== null) buttons.push('resume');
  // Each dot's label says what a press does: the ringed one, the Pen's color, turns the Pen off.
  for (const [name, { value, label }] of Object.entries(COLORS)) {
    const selected = name === state.penColor;
    buttons.push({ name, color: value, label: selected ? 'Stop writing' : label, selected });
  }
  if (canUndo(state)) buttons.push('undo');
  if (canClear(state)) buttons.push('clear');
  return buttons;
}

// Where a touch at (x, y) px is on the Ink: relative to the screen's center, in units of its
// shorter side, so Ink keeps its size and centering on any screen and after a rotation.
function toInk({ x, y, width, height }) {
  const side = Math.min(width, height);
  return { x: (x - width / 2) / side, y: (y - height / 2) / side };
}

// The Strokes the view draws, with their CSS colors: the finished ones, then the one in progress.
function strokesToDraw(state) {
  const all = isWriting(state) ? [...state.strokes, state.touch.stroke] : state.strokes;
  return all.map(({ color, points }) => ({ color: COLORS[color].value, points }));
}

// Adds a point to a Stroke, unless it's too close to the last point kept.
function extend(stroke, point) {
  const last = stroke.points.at(-1);
  if (Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_SPACING) return stroke;
  return { ...stroke, points: [...stroke.points, point] };
}

// Follows the finger: while the Pen is on, extends the Stroke however little it moved; otherwise
// decides Tap or Drag, and what number a Drag has reached.
function follow(touch, input) {
  if (touch.stroke) return { ...touch, stroke: extend(touch.stroke, toInk(input)) };
  const { x, y } = input;
  const isDrag = touch.isDrag || Math.hypot(x - touch.startX, y - touch.startY) >= TAP_LIMIT_PX;
  if (!isDrag) return touch;
  const pxPerMinute = (DRAG_FRACTION * touch.shorterSide) / DRAG_FRACTION_MINUTES;
  const minutes = clamp(touch.fromMinutes + Math.trunc((touch.startY - y) / pxPerMinute), 0, MAX_MINUTES);
  return { ...touch, isDrag, minutes };
}

// Shows the Controls, or hides them. The Pen only lives while the Controls are showing, so hiding
// them turns it off in the same step, leaving the Ink as it is; showing them leaves it off.
function toggleControls(state) {
  if (state.controlsShown) return { ...state, controlsShown: false, penColor: null };
  return { ...state, controlsShown: true };
}

// Undo removes the latest Stroke, whether or not the Pen is on, or once there are none, brings
// back the Ink the latest Clear set aside. There's no redo.
function undo(state) {
  if (state.strokes.length > 0) return { ...state, strokes: state.strokes.slice(0, -1) };
  if (state.setAside !== null) return { ...state, strokes: state.setAside, setAside: null };
  return state;
}

export const timer = {
  id: 'timer',

  initialState() {
    return { now: 0, endsAt: null, pausedLeft: null, touch: null, controlsShown: false, penColor: null, strokes: [], setAside: null };
  },

  saveable(state) {
    const { endsAt, pausedLeft, controlsShown, strokes, setAside } = state;
    return { endsAt, pausedLeft, controlsShown, strokes, setAside };
  },

  // The Pen and any touch always start fresh, so after a restart the Pen is off.
  restore(saved, now) {
    const fresh = { ...timer.initialState(), now };
    if (!isObject(saved)) return fresh;
    const { endsAt, pausedLeft, controlsShown, strokes, setAside } = saved;
    const countdown = isValidSavedCountdown(saved, now) ? { endsAt, pausedLeft, controlsShown } : {};
    const ink = isValidSavedInk(saved) ? { strokes, setAside } : {};
    return timer.step({ ...fresh, ...countdown, ...ink }, { type: 'visible', at: now });
  },

  // Reaching Finished leaves the Controls and the Pen as they were.
  step(previous, input) {
    return respond({ ...previous, now: input.at }, input);
  },

  view(state) {
    return {
      minutesLeft: minutesLeft(state),
      penLabel: penLabel(state),
      timeLeft: timeLeft(state),
      hint: hint(state),
      finished: isFinished(state) && !isSettingTime(state),
      paused: state.pausedLeft !== null && !isSettingTime(state),
      small: makesRoomForInk(state),
      controls: { shown: state.controlsShown, buttons: buttonsFor(state) },
      ink: { width: STROKE_WIDTH, strokes: strokesToDraw(state) },
      keepAwake: isRunning(state),
    };
  },
};

// How the Timer responds to one input; `state.now` is already the input's time.
function respond(state, input) {
  switch (input.type) {
    case 'touchStart': {
      const minutes = minutesLeft(state);
      const touch = {
        startX: input.x,
        startY: input.y,
        shorterSide: input.shorterSide,
        fromMinutes: minutes,
        minutes,
        isDrag: false,
        wasRunning: isRunning(state),
        wasFinished: isFinished(state),
        // It starts where the finger went down, so the start of each letter isn't cut off.
        stroke: !isPenOn(state) ? null : { color: state.penColor, points: [toInk(input)] },
      };
      return { ...state, touch };
    }
    case 'touchMove':
      if (!state.touch) return state;
      return { ...state, touch: follow(state.touch, input) };
    case 'touchEnd': {
      if (!state.touch) return state;
      const { isDrag, minutes, fromMinutes, wasRunning, wasFinished, stroke } = follow(state.touch, input);
      const released = { ...state, touch: null };
      // With the Pen on, every touch adds its Stroke, however short: one that didn't move is a
      // dot, a Stroke with one point. Finishing a Stroke forgets whatever Ink a Clear set aside.
      if (stroke) return { ...released, strokes: [...state.strokes, stroke], setAside: null };
      if (!isDrag) {
        // A Tap (only ever with the Pen off) clears Finished, or otherwise shows or hides the Controls.
        if (wasFinished) return { ...released, endsAt: null };
        return toggleControls(released);
      }
      if (wasRunning && minutes === fromMinutes) return released;
      return { ...released, pausedLeft: null, endsAt: minutes > 0 ? input.at + minutes * MINUTE : null };
    }
    case 'button':
      if (state.touch) return state; // a finger is on the Timer: let that touch finish first
      // The Controls Button only shows or hides the Controls (hiding them turns the Pen off).
      if (input.button === 'controls') return toggleControls(state);
      if (input.button === 'pause' && isRunning(state)) {
        return { ...state, endsAt: null, pausedLeft: state.endsAt - state.now };
      }
      if (input.button === 'resume' && state.pausedLeft !== null) {
        return { ...state, endsAt: state.now + state.pausedLeft, pausedLeft: null };
      }
      // A dot turns the Pen on in its color, or switches to it; the ringed dot turns the Pen off.
      // The dots are only there while the Controls are showing, and the Pen only lives then.
      if (Object.hasOwn(COLORS, input.button)) {
        if (!state.controlsShown) return state;
        return { ...state, penColor: input.button === state.penColor ? null : input.button };
      }
      if (input.button === 'undo') return undo(state);
      // Clear sets all the Ink aside, so an Undo can bring it back, and leaves the Pen as it is.
      if (input.button === 'clear' && canClear(state)) return { ...state, strokes: [], setAside: state.strokes };
      return state;
    case 'touchCancel':
      return { ...state, touch: null };
    default:
      return state;
  }
}
