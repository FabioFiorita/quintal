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
v() { node "$cli" "$@" --run review; }
v doctor
v start
v open /
v viewport 1280 760
v snapshot
v fill textbox Name 'Ada Lovelace'
v click button 'Add greeting'
v press Escape
v screenshot .verify/evidence/greetings.png
v console
v errors
v analytics
v stop
```

Use a distinct `--run` ID for each session. Use `start --client local` to start only the
web app with the offline client. Use `start --platform desktop` to enable the local
desktop export capability in the browser. `status` checks the run, `logs` reads its web server log,
and `analytics` reads the local event log from the open page.
`stop` closes its browser and removes process and database state. Save screenshots
outside the run directory so they survive stopping it.

Walk the [feature map](features/README.md) for the states and expected results.
