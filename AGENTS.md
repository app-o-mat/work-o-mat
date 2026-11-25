# Work-o-mat

An offline iPad home-screen web app made of full-screen Tools. Only the installed home-screen app matters; how it behaves in a normal browser tab doesn't.

- **Zero dependencies**: write everything in plain HTML, CSS and JavaScript (ES modules) and deploy the folder as-is. Test with `node --test`, and write scripts using only Node's built-in modules. If something seems to need a library, ask the owner first. The reasons are in `docs/adr/0001-no-dependencies.md`.
- **Vocabulary**: use the terms in `GLOSSARY.md` (Tool, Controls, Countdown, Minutes Left…) in code, comments and conversation.
- **Decisions**: before changing the architecture, read `docs/adr/`.
