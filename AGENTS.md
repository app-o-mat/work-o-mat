# Work-o-Mat

An offline home-screen web app for iOS devices (iPhone and iPad, mainly iPad), made of full-screen Tools. Only the installed home-screen app matters; how it behaves in a normal browser tab doesn't.

- **Zero dependencies**: write everything in plain HTML, CSS and JavaScript (ES modules) and deploy the folder as-is. Test with Node's built-ins (`node --test` with `node:assert`), and write scripts using only Node's built-in modules. If something seems to need a library, ask the owner first. The reasons are in `docs/adr/0001-no-dependencies.md`.
- **Vocabulary**: use the terms in `GLOSSARY.md` (Tool, Controls, Countdown, Minutes Left…) in code, comments and conversation.
- **Decisions**: before changing the architecture, read `docs/adr/`.
- **Offline cache**: when you change any file the app serves, bump `VERSION` in `sw.js` (and add any new file to its list), or installed copies keep running the old code. Only `localhost`, `127.0.0.1`, `[::1]` and `*.localhost` skip the cache; testing anywhere else (a LAN address, a tunnel, a deploy) needs the bump. Why: `docs/adr/0002-offline-cache-with-manual-version.md`. Change the number in the Version section of `README.md` to match (`docs/adr/0003-version-in-readme.md`).

## Agent skills

### Issue tracker

Local markdown: specs and issues live under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
