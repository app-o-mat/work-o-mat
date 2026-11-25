// The app shell: hosts the current Tool and draws its view.
// It makes no decisions of its own; all behaviour lives in each Tool's state machine.

import { timer } from './tools/timer.js';
import { mountTimerView } from './tools/timer-view.js';

const tools = [{ tool: timer, mountView: mountTimerView }];

const current = tools[0];
const render = current.mountView(document.getElementById('tool'));
const state = current.tool.initialState();

render(current.tool.view(state));

registerServiceWorker();

// iOS suspends home-screen apps rather than closing them, so a downloaded update could
// wait for days. Apply it when the app is launched or brought back to the front.
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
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
