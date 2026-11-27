// What the Footer says: the tiny, dim line in the bottom-right corner. It makes no decisions
// of its own; the shell passes in what it knows and draws the parts this returns, in order.
// Each part is { text, spoken, button }: `spoken` parts are the ones VoiceOver reads, and a
// part with a `button` is drawn as a button, named for what it does.

// What the Footer says for each Auto-Lock situation the shell reports.
const AUTO_LOCK_WORDS = {
  'not-asked': 'Auto-Lock as set',
  paused: 'Auto-Lock paused',
  refused: "Can't pause Auto-Lock",
  unavailable: "Can't pause Auto-Lock before iOS 18.4",
};

const DOT = { text: ' · ', spoken: false };

// `version` is the number the service worker reports, 'dev' on a development host, or
// undefined on the very first visit, before any service worker serves the page.
export function footerParts({ autoLock, controlsShown, version }) {
  const parts = [];
  if (controlsShown) parts.push({ text: AUTO_LOCK_WORDS[autoLock], spoken: true });
  // After a refusal, a tap is the surest way to have iOS agree, so the Footer offers one.
  if (controlsShown && autoLock === 'refused') parts.push({ text: 'Try again', spoken: true, button: 'try-again' });
  if (version !== undefined) parts.push({ text: version === 'dev' ? 'dev' : `v${version}`, spoken: false });
  // The dot only goes between two parts, never at an end.
  return parts.flatMap((part, index) => (index === 0 ? [part] : [DOT, part]));
}
