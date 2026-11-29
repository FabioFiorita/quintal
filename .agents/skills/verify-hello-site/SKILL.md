---
name: verify-hello-site
description: Verify the static Hello marketing site on a disposable local Worker and capture both languages with agent-browser.
---

# Verify Hello site

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium
binary is available, run `pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-hello-site/cli.ts
v() { node "$cli" "$@" --run review; }
v doctor
v start
v open /
v viewport 1280 760
v snapshot
v click link Português
v snapshot
v screenshot .verify/evidence/site-pt-br.png
v errors
v stop
```

Use a distinct run ID for concurrent reviews. Follow the [feature map](features/README.md)
and capture both widths. Use `status` and `logs` to diagnose startup failures.
