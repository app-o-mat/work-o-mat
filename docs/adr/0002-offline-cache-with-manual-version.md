# Offline cache with a hand-bumped version

The app must open instantly with no network, so a service worker serves every file from its own cache and never asks the network first. The usual way to know when files have changed is to put a hash of their contents in their names, which a build step does. ADR 0001 rules out a build step, so the cache is named after a `VERSION` number in `sw.js` that is bumped by hand on every deploy. Changing `sw.js` is what makes installed copies fetch the new version: they download the whole file list fresh, in the background.

## Considered Options

- **Network first, cache as fallback.** Rejected: a slow or flaky connection delays every launch, and the app should feel the same online or off.
- **Serve the cache and update in the background, per file.** Rejected: one launch could mix old and new files, which breaks as soon as modules change together.
- **Hashed file names from a build step.** Rejected by ADR 0001.

## Consequences

- Every deploy that changes a served file must bump `VERSION`, and a new file must be added to the list in `sw.js`. Forget, and installed copies keep the old code without any sign. `AGENTS.md` carries this rule.
- iOS suspends home-screen apps rather than closing them, so a new version takes over when the app is launched or brought back to the front, not only after a true restart. Taking over reloads the page; the Timer's state is saved, so nothing is lost.
- On development hosts (`localhost`, `127.0.0.1`, `[::1]`, `*.localhost`) there's no offline cache at all, so local testing always runs the latest files. Testing anywhere else, such as a LAN address or a tunnel, behaves like a deploy.
