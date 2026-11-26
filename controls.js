// Draws the Controls: the current Tool's buttons and the Tool Picker. It makes no decisions;
// it shows what the Tool's view says and reports which button was pressed.
//
// Each button in the view is either a name ('pause'), drawn as that name's icon, or an object:
// { name, label }, drawn as that name's icon with that label, or { name, color, label, selected },
// a filled dot in `color` (a CSS color value), ringed while selected.
//
// The strip is always on screen. While the Controls are hidden the view lists only the Controls
// Button, which the strip centers at the bottom; while they're showing it lists it first.

const ICONS = {
  // A wrench, in the same line style as Undo and Clear: a handle, and a ring open at the top right
  // with a notch for the jaw. Placeholder art.
  controls: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.82 11.18 4.5 19.5M17.16 3.65A4.5 4.5 0 1 0 20.35 6.84L17.8 6.2Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  resume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  // An arrow curving back to the left, drawn as a line rather than filled.
  undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  // A cross, in the same line style as Undo, so the two are easy to tell apart.
  clear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
};

// The dot is drawn in the button's own color; the ring shows only while the button is selected.
const DOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle class="ring" cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

const LABELS = { pause: 'Pause', resume: 'Resume', undo: 'Undo', clear: 'Clear the Ink' };

const asButton = (button) => (typeof button === 'string' ? { name: button } : button);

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
    const wanted = controls.buttons.map(asButton);
    // Rebuild only when the buttons themselves change, so a button under the finger is never
    // replaced. Labels, and a dot's selected mark (whose label changes with it), are updated in place below.
    const key = wanted.map(({ name, color }) => (color ? `${name}:${color}` : name)).join(' ');
    if (key !== drawn) {
      drawn = key;
      buttons.replaceChildren(...wanted.map(createButton));
      // The CSS shares the strip's width out between this many buttons.
      strip.style.setProperty('--buttons', String(wanted.length));
    }
    wanted.forEach(({ color, label, selected }, index) => {
      const button = buttons.children[index];
      if (label !== undefined) button.setAttribute('aria-label', label);
      if (color) button.setAttribute('aria-pressed', String(Boolean(selected)));
    });
  };
}

function createButton({ name, color, label }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.button = name;
  button.setAttribute('aria-label', label ?? LABELS[name]);
  if (color) {
    button.classList.add('color');
    button.style.color = color;
    button.innerHTML = DOT;
  } else {
    button.innerHTML = ICONS[name];
  }
  return button;
}
