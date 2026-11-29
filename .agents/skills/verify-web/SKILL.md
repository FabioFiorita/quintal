---
name: verify-web
description: Verify Hello or Finances in an isolated local browser with Vite and a disposable Worker. Use for web app behavior and changes to the shared web verification runner.
---

# Verify web apps

Run from the repository root with Node 24 after `pnpm install --frozen-lockfile`.
The pinned `agent-browser` uses local Chrome or Chromium. If it reports a missing
browser, run `pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-web/cli.ts
product=hello # or finances
run=web-review
v() { node "$cli" "$product" "$@" --run "$run"; }
v --help
v doctor
v start
v open /
v snapshot
v stop
```

- [Hello journey](../verify-hello-web/SKILL.md) covers greetings, offline mode,
  analytics and the browser's desktop export stand-in.
- [Finances journey](../verify-finances-web/SKILL.md) covers synthetic bank and
  card activity across months and viewport widths.

Choose a distinct `--run` ID per product session. A real run assigns separate
loopback ports to Vite and the local Worker and checks the API through the Vite
proxy. `status` checks readiness and `logs` reads Vite's output. Save evidence
under `.verify/evidence/<product>/<run>/`. `stop` shuts down the run's browser
and servers and deletes temporary state. Use `v --help` for the product's commands.
