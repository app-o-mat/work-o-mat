# The version is written in the README too

The version a copy is running shows in the app's bottom-right corner, but until now the only place to read the current version was `VERSION` in `sw.js`, which means opening the code. The README now states it in its Version section, so anyone looking at the repo can compare it with the corner of an installed copy and tell whether that copy has updated. The cost is that the number lives in two places, `sw.js` and the README, and every bump must change both.

## Considered Options

- **Keep `sw.js` as the only place.** Rejected: checking whether a device is up to date shouldn't need reading the service worker.
- **Generate the README line from `sw.js`.** Rejected: that needs a build step, which ADR 0001 rules out.

## Consequences

- Bumping `VERSION` in `sw.js` (ADR 0002) now also means changing the number in the README's Version section. `AGENTS.md` carries this rule.
- If the two ever disagree, `sw.js` is right: it's the number installed copies actually see.
