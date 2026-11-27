// What the Footer says: the tiny, dim line in the bottom-right corner. It makes no decisions
// of its own; the shell passes in what it knows and draws the text this returns.

// `version` is the number the service worker reports, 'dev' on a development host, or
// undefined on the very first visit, before any service worker serves the page.
export function footerText({ version }) {
  if (version === undefined) return '';
  return version === 'dev' ? 'dev' : `v${version}`;
}
