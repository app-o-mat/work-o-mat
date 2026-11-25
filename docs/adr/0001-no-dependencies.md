# No dependencies, no build step

Work-o-mat is plain HTML, CSS and JavaScript (native ES modules). The folder is deployed exactly as it sits in the repo. There are no npm packages, no CDN scripts or fonts, no frameworks and no bundler or transpiler. This includes dev tooling: tests use Node's built-ins (`node --test` with `node:assert`), and helper scripts use only Node's built-in modules.

The app is small, has to run fully offline from its own cache, and should keep working for years without upkeep. A dependency would bring a build step, update churn and files that must be cached or fetched. For what this app does, it would add nothing that a few lines of plain code can't do.

## Consequences

- There is no `package.json` with dependencies and no `node_modules`. If something seems to need a library, write the small piece you need or raise it with the owner first. Don't install anything.
- Fonts are system fonts only (`ui-monospace` for the digits), so nothing has to be downloaded or cached.
