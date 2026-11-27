// The app shell: hosts the current Tool and draws its view.
// It makes no decisions of its own; all behavior lives in each Tool's state machine.

import { timer } from './tools/timer.js';
import { mountTimerView } from './tools/timer-view.js';
import { mountControls } from './controls.js';
import { createWakeLock } from './wake-lock.js';
import { footerParts } from './footer.js';

const tools = [{ tool: timer, mountView: mountTimerView }];

// Saved in local storage, which belongs to the installed home-screen app.
const LAST_TOOL_KEY = 'work-o-mat:last-tool';
const stateKey = (tool) => `work-o-mat:tool:${tool.id}`;

function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null; // unreadable: the Tool starts fresh
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error('Could not save', key, error);
  }
}

// The app reopens in the last Tool used.
const current = tools.find(({ tool }) => tool.id === load(LAST_TOOL_KEY)) ?? tools[0];
save(LAST_TOOL_KEY, current.tool.id);

const root = document.getElementById('tool');
const renderTool = current.mountView(root);
const drawControls = mountControls({
  strip: document.getElementById('controls'),
  buttons: document.getElementById('tool-buttons'),
  toolPicker: document.getElementById('tool-picker'),
  toolCount: tools.length,
  onPress: (button) => {
    apply({ type: 'button', button, at: Date.now() });
    wakeLock.tryAgain();
  },
});
// Restored after sleep, closing or an update, caught up with the time that passed.
let state = current.tool.restore(load(stateKey(current.tool)), Date.now());
let lastSaved = current.tool.saveable(state);

// What the Footer shows: the version running, and while the Controls are showing, whether
// Auto-Lock is Paused, with Try Again after a refusal. Each arrives on its own, so the
// Footer is redrawn whenever one changes.
const footer = { autoLock: 'not-asked', controlsShown: false, version: undefined };
const footerElement = document.getElementById('footer');
let footerDrawn = '';
function drawFooter(change) {
  Object.assign(footer, change);
  const parts = footerParts(footer);
  // Rebuild only when the parts change, so Try Again is never replaced under the finger.
  const key = JSON.stringify(parts);
  if (key === footerDrawn) return;
  footerDrawn = key;
  footerElement.replaceChildren(...parts.map(createFooterPart));
}
function createFooterPart({ text, spoken, button }) {
  const element = document.createElement(button ? 'button' : 'span');
  element.textContent = text;
  if (button) {
    element.type = 'button';
    element.dataset.button = button;
  } else if (!spoken) {
    element.setAttribute('aria-hidden', 'true');
  }
  return element;
}

const wakeLock = createWakeLock((autoLock) => drawFooter({ autoLock }));
const keepAwake = wakeLock.keepAwake;
// The Footer sits outside the Tool, so tapping Try Again never reaches the Timer: it can't
// show or hide the Controls, lay Ink or set the time.
footerElement.addEventListener('click', (event) => {
  if (event.target.closest('button')?.dataset.button === 'try-again') wakeLock.tryAgain();
});

function render() {
  const view = current.tool.view(state);
  renderTool(view);
  drawControls(view.controls);
  drawFooter({ controlsShown: view.controls.shown });
  keepAwake(view.keepAwake);
}

function apply(input) {
  state = current.tool.step(state, input);
  // A Tool keeps the parts it hasn't changed as they were, so comparing each part by identity
  // finds a change without turning all the Ink into JSON several times a second.
  const saveable = current.tool.saveable(state);
  const changed = Object.keys(saveable).some((key) => !Object.is(saveable[key], lastSaved[key]));
  if (changed) {
    lastSaved = saveable;
    save(stateKey(current.tool), saveable);
  }
  render();
}

render();

// Touches become timestamped inputs that carry the screen's size in px.
// Only the first finger counts.
function touchInput(type, event) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  return { type, x: event.clientX, y: event.clientY, width, height, at: Date.now() };
}
let activePointer = null;
root.addEventListener('pointerdown', (event) => {
  if (activePointer !== null) return;
  activePointer = event.pointerId;
  root.setPointerCapture(event.pointerId);
  const input = touchInput('touchStart', event);
  apply({ ...input, shorterSide: Math.min(input.width, input.height) });
});
root.addEventListener('pointermove', (event) => {
  if (event.pointerId !== activePointer) return;
  apply(touchInput('touchMove', event));
});
root.addEventListener('pointerup', (event) => {
  if (event.pointerId !== activePointer) return;
  activePointer = null;
  apply(touchInput('touchEnd', event));
  wakeLock.tryAgain();
});
// With Scribble on (iPadOS turns Apple Pencil handwriting into text), the system claims some fast
// Pencil touches before they reach the page, so those Strokes never start. Canceling the touch
// events tells it the Tool handles every touch itself. Pointer events still arrive, and the
// Controls' buttons sit outside the Tool, so their clicks are unaffected.
const keepTouch = (event) => event.preventDefault();
root.addEventListener('touchstart', keepTouch, { passive: false });
root.addEventListener('touchmove', keepTouch, { passive: false });
// The system took the touch (an edge swipe, a notification) or it went missing: drop it.
function cancelTouch() {
  if (activePointer === null) return;
  activePointer = null;
  apply({ type: 'touchCancel', at: Date.now() });
}
root.addEventListener('pointercancel', (event) => event.pointerId === activePointer && cancelTouch());
root.addEventListener('lostpointercapture', (event) => event.pointerId === activePointer && cancelTouch());

// The ticks aren't lined up with the clock's seconds, so they come often enough that the Time
// Left never visibly skips or lingers on a second.
const tick = () => apply({ type: 'tick', at: Date.now() });
setInterval(tick, 250);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') apply({ type: 'visible', at: Date.now() });
  else cancelTouch();
});

registerServiceWorker();

// iOS suspends home-screen apps rather than closing them, so a downloaded update could
// wait for days. Apply it when the app is launched or brought back to the front.
// On a development host (localhost) there's no offline cache, so the page runs the latest files.
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    if (isDevelopmentHost(location.hostname)) {
      showVersion('dev');
      await removeServiceWorker();
      return;
    }
    askVersion();
    const registration = await navigator.serviceWorker.register('sw.js');
    const takeOverIfWaiting = () => registration.waiting?.postMessage('take-over');
    takeOverIfWaiting();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        takeOverIfWaiting();
        registration.update();
      }
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
  } catch (error) {
    console.error('Service worker registration failed', error);
  }
}

// The Footer shows the version running, so you can see when an update has taken over.
// It comes from the service worker that served the page, which holds VERSION.
// On the very first visit no worker serves the page yet, so the Footer has no version.
function showVersion(version) {
  drawFooter({ version });
}
function askVersion() {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return;
  const channel = new MessageChannel();
  channel.port1.onmessage = (event) => showVersion(event.data);
  worker.postMessage('version', [channel.port2]);
}

async function removeServiceWorker() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key.startsWith('work-o-mat')).map((key) => caches.delete(key)));
}

// Same rule as in sw.js.
function isDevelopmentHost(host) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(host) || host.endsWith('.localhost');
}
