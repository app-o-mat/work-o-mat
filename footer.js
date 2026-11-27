// What the Footer says: the tiny, dim line in the bottom-right corner. It makes no decisions
// of its own; the shell passes in what it knows and draws the text this returns.

// What the Footer says for each Auto-Lock situation the shell reports.
const AUTO_LOCK_WORDS = {
  'not-asked': 'Auto-Lock as set',
  paused: 'Auto-Lock paused',
  refused: "Can't pause Auto-Lock",
  unavailable: "Can't pause Auto-Lock before iOS 18.4",
};

// `version` is the number the service worker reports, 'dev' on a development host, or
// undefined on the very first visit, before any service worker serves the page.
export function footerText({ autoLock, controlsShown, version }) {
  const versionText = version === undefined ? '' : version === 'dev' ? 'dev' : `v${version}`;
  if (!controlsShown) return versionText;
  // The dot only goes between two things, never at an end.
  return [AUTO_LOCK_WORDS[autoLock], versionText].filter(Boolean).join(' · ');
}

// What VoiceOver reads from the Footer: the Auto-Lock status alone, never the version.
export function footerSpoken({ autoLock, controlsShown }) {
  return controlsShown ? AUTO_LOCK_WORDS[autoLock] : '';
}
