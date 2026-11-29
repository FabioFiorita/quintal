---
name: verify-hello-web
description: Verify the Hello web app through the real local Worker, or open it with the offline client, using an isolated agent-browser session.
---

# Verify Hello web

Run from the repository root after `pnpm install --frozen-lockfile`. The pinned workspace
`agent-browser` uses an available local Chrome or Chromium. If it reports a missing browser,
run `pnpm --filter @quintal/tooling exec agent-browser install` to install one in the user cache.

```sh
cli=.agents/skills/verify-hello-web/cli.ts
run=web-review
v() { node "$cli" "$@" --run "$run"; }
v doctor
v start
v open /
v viewport 1280 760
v wait 'No greetings yet.'
v snapshot
v fill textbox Name 'Ada Lovelace'
v click button 'Add greeting'
v wait 'Hello, Ada Lovelace!'
v screenshot ".verify/evidence/$run/greetings.png"
v console
v errors
v analytics
v stop
```

The [shared web entry](../verify-web/SKILL.md) accepts `hello` and uses the
same commands and run IDs as this entry.

Use a distinct `--run` ID for each session. Use `start --client local` for the
offline client and `start --platform desktop` for the browser's desktop export
stand-in. `status` checks the run, `logs` reads its web server log,
`analytics` reads the current page's local events, and `inspect` reads field
validation and measures the page and submit button. `stop` closes the browser
and removes process and database state. Save screenshots in a separate
evidence directory for each run.

Walk the [feature map](features/README.md) for the states and expected results.
