---
name: verify-finances-web
description: Verify the Finances monthly review in a local browser with the synthetic Finances Worker and an isolated Vite session.
---

# Verify Finances web

Use the [shared web runner](../verify-web/SKILL.md) from the repository root.
The local Worker serves the checked-in synthetic accounts and months.

```sh
cli=.agents/skills/verify-web/cli.ts
run=finances-review
v() { node "$cli" finances "$@" --run "$run"; }
v doctor
v start
v open /
v viewport 1280 760
v wait 'Scheduled internet payment'
v snapshot
```

Walk the [monthly review feature map](features/README.md) at 1280 px and 320 px.
Save screenshots outside the run state, for example
`v screenshot ".verify/evidence/finances/$run/october-card.png"`.
Finish with `v console`, `v errors`, then `v stop` and `v status`.
