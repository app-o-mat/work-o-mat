// The Timer Tool: a pure state machine. No DOM, no real clock, no storage.
// Every Tool exposes the same interface:
//   initialState()      -> plain, serialisable state
//   step(state, input)  -> next state (input carries its own timestamp)
//   view(state)         -> what the shell should draw

export const timer = {
  id: 'timer',

  initialState() {
    return { minutesLeft: 0 };
  },

  step(state, _input) {
    return state;
  },

  view(state) {
    return { minutesLeft: state.minutesLeft };
  },
};
