// The Timer Tool: a pure state machine. No DOM, no real clock, no storage.
// Every Tool exposes the same interface:
//   initialState()      -> plain, serialisable state
//   step(state, input)  -> next state (input carries its own timestamp)
//   saveable(state)     -> the part of the state worth keeping (plain data; changes only when the Timer does)
//   restore(saved, now) -> state from what saveable() returned, caught up to `now`
//   view(state)         -> what the shell should draw

const MINUTE = 60_000;

// Dragging this fraction of the screen's shorter side sets this many minutes.
const DRAG_FRACTION = 0.4;
const DRAG_FRACTION_MINUTES = 25;
const MAX_MINUTES = 99;
// A touch that moves less than this (in any direction) is a Tap; anything further is a Drag.
const TAP_LIMIT_PX = 10;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// State:
//   now     time of the latest input
//   endsAt  when the Countdown reaches 0, or null when the Timer is idle. It stays set
//           after that time passes (the Timer is Finished) until a Tap or Drag clears it.
//   pausedLeft  time left when the Countdown was Paused, or null when not Paused
//   touch   the finger currently down (a Tap until it moves far enough to be a Drag), or null.
//           It remembers whether the Timer was running or Finished when the finger went down.
//   controlsShown  whether a Tap has shown the Controls

// Finished: the Countdown has reached 0 and nobody has cleared it yet.
const isFinished = (state) => state.endsAt !== null && state.now >= state.endsAt;
const isRunning = (state) => state.endsAt !== null && !isFinished(state);
const isDragging = (state) => state.touch?.isDrag ?? false;

function minutesLeft(state) {
  if (isDragging(state)) return state.touch.minutes;
  if (state.pausedLeft !== null) return Math.ceil(state.pausedLeft / MINUTE);
  if (state.endsAt === null) return 0;
  return Math.max(0, Math.ceil((state.endsAt - state.now) / MINUTE));
}

// Saved state is trusted only if it's something this Timer could have produced at `now`:
// at most one of endsAt/pausedLeft, and never more than MAX_MINUTES left.
function isValidSaved(saved, now) {
  if (typeof saved !== 'object' || saved === null) return false;
  const { endsAt, pausedLeft, controlsShown } = saved;
  const longest = MAX_MINUTES * MINUTE;
  const validEnd = endsAt === null || (Number.isFinite(endsAt) && endsAt - now <= longest);
  const validPause = pausedLeft === null || (Number.isFinite(pausedLeft) && pausedLeft > 0 && pausedLeft <= longest);
  return validEnd && validPause && !(endsAt !== null && pausedLeft !== null) && typeof controlsShown === 'boolean';
}

// The Controls' buttons for the Timer as it is now.
function buttonsFor(state) {
  if (isRunning(state)) return ['pause'];
  if (state.pausedLeft !== null) return ['resume'];
  return [];
}

// Follows the finger to (x, y): decides Tap or Drag, and what number a Drag has reached.
function follow(touch, { x, y }) {
  const isDrag = touch.isDrag || Math.hypot(x - touch.startX, y - touch.startY) >= TAP_LIMIT_PX;
  if (!isDrag) return touch;
  const pxPerMinute = (DRAG_FRACTION * touch.shorterSide) / DRAG_FRACTION_MINUTES;
  const minutes = clamp(touch.fromMinutes + Math.trunc((touch.startY - y) / pxPerMinute), 0, MAX_MINUTES);
  return { ...touch, isDrag, minutes };
}

export const timer = {
  id: 'timer',

  initialState() {
    return { now: 0, endsAt: null, pausedLeft: null, touch: null, controlsShown: false };
  },

  saveable(state) {
    const { endsAt, pausedLeft, controlsShown } = state;
    return { endsAt, pausedLeft, controlsShown };
  },

  restore(saved, now) {
    if (!isValidSaved(saved, now)) return { ...timer.initialState(), now };
    const { endsAt, pausedLeft, controlsShown } = saved;
    return timer.step({ ...timer.initialState(), endsAt, pausedLeft, controlsShown }, { type: 'visible', at: now });
  },

  step(previous, input) {
    const next = respond({ ...previous, now: input.at }, input);
    // The Controls hide whenever they have nothing to show: when idle, and when Finished
    // (so the pulsing 0 is alone on the screen). Revisit once the Tool Picker has Tools in it.
    return next.controlsShown && buttonsFor(next).length === 0 ? { ...next, controlsShown: false } : next;
  },

  view(state) {
    return {
      minutesLeft: minutesLeft(state),
      finished: isFinished(state) && !isDragging(state),
      paused: state.pausedLeft !== null && !isDragging(state),
      controls: { shown: state.controlsShown, buttons: buttonsFor(state) },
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
      };
      return { ...state, touch };
    }
    case 'touchMove':
      if (!state.touch) return state;
      return { ...state, touch: follow(state.touch, input) };
    case 'touchEnd': {
      if (!state.touch) return state;
      const { isDrag, minutes, fromMinutes, wasRunning, wasFinished } = follow(state.touch, input);
      const released = { ...state, touch: null };
      if (!isDrag) {
        // A Tap clears Finished, or otherwise shows or hides the Controls.
        if (wasFinished) return { ...released, endsAt: null };
        return { ...released, controlsShown: !state.controlsShown };
      }
      if (wasRunning && minutes === fromMinutes) return released;
      return { ...released, pausedLeft: null, endsAt: minutes > 0 ? input.at + minutes * MINUTE : null };
    }
    case 'button':
      if (state.touch) return state; // a finger is on the Timer: let that touch finish first
      if (input.button === 'pause' && isRunning(state)) {
        return { ...state, endsAt: null, pausedLeft: state.endsAt - state.now };
      }
      if (input.button === 'resume' && state.pausedLeft !== null) {
        return { ...state, endsAt: state.now + state.pausedLeft, pausedLeft: null };
      }
      return state;
    case 'touchCancel':
      return { ...state, touch: null };
    default:
      return state;
  }
}
