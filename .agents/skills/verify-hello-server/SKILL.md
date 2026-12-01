---
name: verify-hello-server
description: Start a disposable Hello Worker with local D1 and verify API changes against the feature map.
---

# Verify Hello server

From the repository root:

```sh
cli=.agents/skills/verify-hello-server/cli.ts
node "$cli" doctor
node "$cli" start --run greetings
node "$cli" request GET /health --run greetings
node "$cli" request POST /greetings '{"name":"Ada"}' --run greetings
node "$cli" request GET /greetings --run greetings
node "$cli" status --run greetings
node "$cli" logs --run greetings
node "$cli" stop --run greetings
```

Use a distinct `--run` name for each concurrent run. Each start applies the current
migrations to a fresh local D1 database. Wrangler's build files and database live
in the run directory, which `stop` removes. Add `--json` for machine-readable
output or `--help` for command usage. Follow the [feature map](features/README.md)
and capture the HTTP status and body for each case you verify.
