// Draws the Controls: the current Tool's buttons and the Tool Picker. It makes no decisions;
// it shows what the Tool's view says and reports which button was pressed.

const ICONS = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  resume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
};

const LABELS = { pause: 'Pause', resume: 'Resume' };

export function mountControls({ strip, buttons, toolPicker, toolCount, onPress }) {
  toolPicker.hidden = toolCount < 2;
  let drawn = '';

  // iOS only shows a button's :active (pressed) look when a touchstart listener exists.
  strip.addEventListener('touchstart', () => {}, { passive: true });

  buttons.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) onPress(button.dataset.button);
  });

  return function draw(controls) {
    strip.hidden = !controls.shown;
    const key = controls.buttons.join(' ');
    if (key === drawn) return; // don't replace a button under the finger
    drawn = key;
    buttons.replaceChildren(
      ...controls.buttons.map((name) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.button = name;
        button.setAttribute('aria-label', LABELS[name]);
        button.innerHTML = ICONS[name];
        return button;
      }),
    );
  };
}
