// Draws the Timer's view into the DOM. It makes no decisions; it only shows what the view says.

export function mountTimerView(root) {
  const minutesLeft = document.createElement('div');
  minutesLeft.className = 'minutes-left';
  root.replaceChildren(minutesLeft);

  return function render(view) {
    minutesLeft.textContent = String(view.minutesLeft);
    minutesLeft.classList.toggle('finished', view.finished);
    minutesLeft.classList.toggle('paused', view.paused);
  };
}
