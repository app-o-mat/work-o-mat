// Pauses Auto-Lock while the current Tool's view asks for it. It makes no decisions:
// the shell calls keepAwake(view.keepAwake) on every redraw, including when the app
// returns to the front (the system drops the pause whenever the app is hidden), and
// tryAgain() at the end of every touch and on every button press, Try Again included.
// iOS refuses a request that no tap is behind, such as when the app reopens or comes back
// to the front mid-Countdown, so the next tap is when asking again can work.
// Before iOS/iPadOS 18.4 the app can't ask in home-screen apps; failures are silent here,
// but each change of situation is reported, so the Footer can show it:
//   'not-asked'   not asked for, or asked and not yet granted
//   'paused'      iOS granted it
//   'refused'     iOS refused it
//   'unavailable' the app has no way to ask

export function createWakeLock(onChange) {
  let wanted = false;
  let lock = null;
  let requesting = false;
  // After a refusal, don't ask again until something changes: what's wanted, or the app
  // coming back to the front. Otherwise a refusing system would be asked in a tight loop.
  let refused = false;
  let reported;

  function report() {
    let situation = 'not-asked';
    if (!('wakeLock' in navigator)) situation = 'unavailable';
    else if (lock) situation = 'paused';
    else if (wanted && refused) situation = 'refused';
    if (situation === reported) return;
    reported = situation;
    onChange(situation);
  }

  // Registered before the shell's own listener, so it runs before the shell redraws.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refused = false;
  });

  async function sync() {
    report();
    if (!('wakeLock' in navigator)) return;
    if (wanted && !lock && !requesting && !refused && document.visibilityState === 'visible') {
      requesting = true;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        sentinel.addEventListener('release', () => {
          if (lock !== sentinel) return; // only forget this lock, never a newer one
          lock = null;
          report();
        });
        lock = sentinel;
      } catch (error) {
        refused = true; // not allowed or not supported: the screen just sleeps as usual
        // Web Inspector shows why, which the Footer can't.
        console.warn(`Auto-Lock not paused: ${error?.name}: ${error?.message}`);
      } finally {
        requesting = false;
      }
      sync(); // what's wanted may have changed while the request was in flight
    } else if (!wanted && lock) {
      const releasing = lock;
      lock = null;
      releasing.release().catch(() => {});
      report();
    }
  }

  return {
    keepAwake(value) {
      if (value !== wanted) refused = false;
      wanted = value;
      sync();
    },
    // Ask once more, straight away, so the request happens inside the tap.
    // Only after a refusal, so a tap asks at most once and can never start a loop.
    tryAgain() {
      if (!wanted || !refused) return;
      refused = false;
      sync();
    },
  };
}
