// Keeps the screen on while the current Tool's view asks for it. It makes no decisions:
// the shell calls keepAwake(view.keepAwake) on every redraw, including when the app
// returns to the front (the system drops the lock whenever the app is hidden).
// Before iOS/iPadOS 18.4 the lock doesn't work in home-screen apps; failures are silent.

export function createWakeLock() {
  let wanted = false;
  let lock = null;
  let requesting = false;
  // After a refusal, don't ask again until something changes: what's wanted, or the app
  // coming back to the front. Otherwise a refusing system would be asked in a tight loop.
  let refused = false;

  // Registered before the shell's own listener, so it runs before the shell redraws.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refused = false;
  });

  async function sync() {
    if (!('wakeLock' in navigator)) return;
    if (wanted && !lock && !requesting && !refused && document.visibilityState === 'visible') {
      requesting = true;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        sentinel.addEventListener('release', () => {
          if (lock === sentinel) lock = null; // only forget this lock, never a newer one
        });
        lock = sentinel;
      } catch {
        refused = true; // not allowed or not supported: the screen just sleeps as usual
      } finally {
        requesting = false;
      }
      sync(); // what's wanted may have changed while the request was in flight
    } else if (!wanted && lock) {
      const releasing = lock;
      lock = null;
      releasing.release().catch(() => {});
    }
  }

  return function keepAwake(value) {
    if (value !== wanted) refused = false;
    wanted = value;
    sync();
  };
}
