// Draws the Controls: the current Tool's buttons and the Tool Picker. It makes no decisions;
// it shows what the Tool's view says and reports which button was pressed.
//
// Each button in the view is either a name ('pause'), drawn as that name's icon, or
// { name, colour, selected }: a filled dot in `colour` (a CSS colour value), ringed while selected.

const ICONS = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  resume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
};

// The dot is drawn in the button's own colour; the ring shows only while the button is selected.
const DOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle class="ring" cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

const LABELS = { pause: 'Pause', resume: 'Resume' };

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
    strip.hidden = !controls.shown;
    const wanted = controls.buttons.map(asButton);
    // Rebuild only when the buttons themselves change, so a button under the finger is never
    // replaced. The selected mark is updated in place below.
    const key = wanted.map(({ name, colour }) => (colour ? `${name}:${colour}` : name)).join(' ');
    if (key !== drawn) {
      drawn = key;
      buttons.replaceChildren(...wanted.map(createButton));
    }
    wanted.forEach(({ colour, selected }, index) => {
      if (colour) buttons.children[index].setAttribute('aria-pressed', String(Boolean(selected)));
    });
  };
}

function createButton({ name, colour }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.button = name;
  button.setAttribute('aria-label', LABELS[name] ?? name);
  if (colour) {
    button.classList.add('colour');
    button.style.color = colour;
    button.innerHTML = DOT;
  } else {
    button.innerHTML = ICONS[name];
  }
  return button;
}
