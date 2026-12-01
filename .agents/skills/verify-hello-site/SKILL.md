---
name: verify-hello-site
description: Verify the static Hello marketing site on a disposable local Worker and capture both languages with agent-browser.
---

# Verify Hello site

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium
binary is available, run `pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-hello-site/cli.ts
run=site-review
v() { node "$cli" "$@" --run "$run"; }
v doctor
v start
v open /
v viewport 1280 760
v snapshot
v inspect
v screenshot ".verify/evidence/$run/en-1280.png"
v click link Português
v snapshot
v inspect
v screenshot ".verify/evidence/$run/pt-br-1280.png"
v viewport 320 760
v snapshot
v inspect
v screenshot ".verify/evidence/$run/pt-br-320.png"
v click link English
v snapshot
v inspect
v screenshot ".verify/evidence/$run/en-320.png"
v console
v errors
v stop
```

Use a distinct run ID for concurrent reviews. Astro's build files, Wrangler
state, and the browser profile live in the run directory. `stop` removes it.
Save evidence in a separate directory for each run. Follow the
[feature map](features/README.md) and use `status` and `logs` to diagnose startup failures.
