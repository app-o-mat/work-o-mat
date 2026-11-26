// Draws the Timer's view into the DOM. It makes no decisions; it only shows what the view says.

export function mountTimerView(root) {
  const settled = document.createElement('canvas');
  const latest = document.createElement('canvas');
  settled.className = latest.className = 'ink';
  const minutesLeft = document.createElement('div');
  minutesLeft.className = 'minutes-left';
  // The line at the top: the Pen Label, the Time Left or the Hint. The view never asks for more
  // than one at once.
  const penLabel = topLine('pen-label');
  const timeLeft = topLine('time-left');
  const hint = topLine('hint');
  root.replaceChildren(settled, latest, minutesLeft, penLabel, timeLeft, hint);
  const drawInk = mountInk(settled, latest);

  return function render(view) {
    // The shell ticks four times a second, so text is only replaced when it changes.
    const minutes = String(view.minutesLeft);
    if (minutesLeft.textContent !== minutes) minutesLeft.textContent = minutes;
    show(penLabel, view.penLabel);
    show(timeLeft, view.timeLeft);
    show(hint, view.hint);
    minutesLeft.classList.toggle('finished', view.finished);
    minutesLeft.classList.toggle('paused', view.paused);
    minutesLeft.classList.toggle('small', view.small);
    drawInk(view.ink);
  };
}

function topLine(className) {
  const line = document.createElement('div');
  line.className = `top-line ${className}`;
  line.hidden = true;
  return line;
}

// Shows the text, or hides the element when it's null.
function show(element, text) {
  element.hidden = text === null;
  if (text !== null && element.textContent !== text) element.textContent = text;
}

// Draws Ink on two full-screen canvases, sharp at the device's pixel ratio. Points come in units
// of the screen's shorter side, relative to its center, so Ink keeps its size and centering when
// the screen turns.
//
// To keep up with the finger, only the latest Stroke is drawn again when it grows: it has a
// canvas of its own, on top of one holding all the Strokes before it. Every Stroke is always
// drawn whole, so it looks the same while it's written as after.
function mountInk(settledCanvas, latestCanvas) {
  const settled = settledCanvas.getContext('2d');
  const latest = latestCanvas.getContext('2d');
  let ink = { width: 0, strokes: [] };
  // What each canvas shows, as { first, count } per Stroke: its first point (which identifies
  // it) and how many points it had. Null means the canvas needs drawing from scratch.
  let onSettled = null;
  let onLatest = null;

  function fitToScreen() {
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const side = Math.min(width, height);
    for (const context of [settled, latest]) {
      context.canvas.width = Math.round(width * ratio); // resizing also clears the canvas
      context.canvas.height = Math.round(height * ratio);
      // From Ink units to device pixels: the origin at the center, one unit per shorter side.
      context.setTransform(side * ratio, 0, 0, side * ratio, (width * ratio) / 2, (height * ratio) / 2);
      context.lineCap = 'round';
      context.lineJoin = 'round';
    }
    onSettled = onLatest = null;
  }

  // Draws a Stroke: straight to the first midpoint between its points, curves through the
  // midpoints after that, and straight to its last point. A Stroke with one point is a dot: a
  // filled circle one line width across, the same as the round end of a longer Stroke.
  function trace(context, { color, points }) {
    if (points.length === 1) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(points[0].x, points[0].y, ink.width / 2, 0, 2 * Math.PI);
      context.fill();
      return;
    }
    const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    context.strokeStyle = color;
    context.lineWidth = ink.width;
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const end = midpoint(points[i], points[i + 1]);
      context.quadraticCurveTo(points[i].x, points[i].y, end.x, end.y);
    }
    const last = points.at(-1);
    context.lineTo(last.x, last.y);
    context.stroke();
  }

  const clear = (context) => {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    context.restore();
  };
  const record = ({ points }) => ({ first: points[0], count: points.length });
  const same = (a, b) => a.first === b.first && a.count === b.count;

  function draw() {
    const before = ink.strokes.slice(0, -1);
    const last = ink.strokes.at(-1);

    // The settled canvas only ever gains Strokes, unless one went away (or the screen changed).
    const gained =
      onSettled !== null &&
      onSettled.length <= before.length &&
      onSettled.every((drawn, i) => same(drawn, record(before[i])));
    if (!gained) {
      clear(settled);
      onSettled = [];
    }
    before.slice(onSettled.length).forEach((stroke) => trace(settled, stroke));
    onSettled = before.map(record);

    if (onLatest !== null && last && same(onLatest, record(last))) return;
    clear(latest);
    if (last) trace(latest, last);
    onLatest = last ? record(last) : null;
  }

  window.addEventListener('resize', () => {
    fitToScreen();
    draw();
  });
  fitToScreen();

  return function render(next) {
    if (next.width !== ink.width) onSettled = onLatest = null;
    ink = next;
    draw();
  };
}
