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
//   endsAt  end time of the running Countdown, or null when there isn't one
//   touch   the finger currently down (a Tap until it moves far enough to be a Drag), or null
function minutesLeft(state) {
  if (state.touch) return state.touch.minutes;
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
        };
        return { ...state, touch };
      }
      case 'touchMove':
        if (!state.touch) return state;
        return { ...state, touch: follow(state.touch, input) };
      case 'touchEnd': {
        if (!state.touch) return state;
        const { isDrag, minutes, fromMinutes } = follow(state.touch, input);
        const unchanged = !isDrag || (minutes === fromMinutes && state.endsAt !== null);
        if (unchanged) return { ...state, touch: null };
        return { ...state, touch: null, endsAt: minutes > 0 ? input.at + minutes * MINUTE : null };
      }
      case 'touchCancel':
        return { ...state, touch: null };
      default:
        return state;
    }
  },

  view(state) {
    return { minutesLeft: minutesLeft(state) };
  },
};
