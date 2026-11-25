// The Timer Tool: a pure state machine. No DOM, no real clock, no storage.
// Every Tool exposes the same interface:
//   initialState()      -> plain, serialisable state
//   step(state, input)  -> next state (input carries its own timestamp)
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
//   touch   the finger currently down (a Tap until it moves far enough to be a Drag), or null.
//           It remembers whether the Timer was running or Finished when the finger went down.

// Finished: the Countdown has reached 0 and nobody has cleared it yet.
const isFinished = (state) => state.endsAt !== null && state.now >= state.endsAt;
const isRunning = (state) => state.endsAt !== null && !isFinished(state);
const isDragging = (state) => state.touch?.isDrag ?? false;

function minutesLeft(state) {
  if (isDragging(state)) return state.touch.minutes;
  if (state.endsAt === null) return 0;
  return Math.max(0, Math.ceil((state.endsAt - state.now) / MINUTE));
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
    return { now: 0, endsAt: null, touch: null };
  },

  step(previous, input) {
    const state = { ...previous, now: input.at };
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
        if (!isDrag) return wasFinished ? { ...released, endsAt: null } : released; // a Tap clears Finished
        if (wasRunning && minutes === fromMinutes) return released;
        return { ...released, endsAt: minutes > 0 ? input.at + minutes * MINUTE : null };
      }
      case 'touchCancel':
        return { ...state, touch: null };
      default:
        return state;
    }
  },

  view(state) {
    return { minutesLeft: minutesLeft(state), finished: isFinished(state) && !isDragging(state) };
  },
};
