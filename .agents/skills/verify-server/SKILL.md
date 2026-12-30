---
name: verify-server
description: Run Tastik's, Capshug's or Porcelain's real server on this machine and use its API as made-up people, with a clock you move, its scheduled jobs, its database, and everything it sent. Use it to check business logic without a browser or a phone.
---

# Verify the server

Schedules, permissions, totals, subscriptions, reminders and sync live in the server, so check them here first.
A browser or a phone then only has to show that the screen is right.

This is the product's own code: its routes, its rules and its database with every migration. Only what it calls
outside is pretend: the store, the model, push, email and Cloudflare. Each run has its own port and an empty database in memory, so
runs never meet and leave nothing behind.

```sh
app=capshug # or tastik, porcelain
run=$app-review
v() { node .agents/skills/verify-server/cli.ts --app "$app" "$@" --run "$run"; }
v start
```

It takes about two seconds. After editing server code, `v stop` and `v start` again.

## Use the API

```sh
v routes medicines                 # each route with what it takes; "?" may be left out
v route POST /api/medicines        # everything about one
v as ana GET /api/medicines
v as ana POST /api/medicines time-zone:America/Sao_Paulo '{"name":"Losartana", …}'
v as nobody GET /api/medicines     # signed out
```

Any name is a person: `ana` becomes ana@example.com with an account the first time you use it. Two names are two
accounts, which is how to check that one can't reach the other's data. Headers go before the body as `name:value`, and
`@file` sends a file. `v person ana` prints the password and the headers for `curl` or a script. Sign-in and
password routes are Better Auth's, under `/api/auth/`, and aren't in `v routes`.

## Change what surrounds it

```sh
v clock 2026-03-01T07:00-03:00     # or +3d, -2h, +15m, now; it runs on from there
v jobs                             # what the schedule runs, at that time
v subscription ana free-week       # or yearly, monthly, ended; on, off or unreachable for everyone
v ai-answer '{"name":"Losartana"}' # the model's next answer
v reset
```

The clock moves for everything at once, sign-ins included, and people sign in again by themselves. A plan renews
until you say `ended`. Capshug and Tastik start with everyone subscribed, until you give someone a plan.

## See what happened

```sh
v sent                             # emails with their links, pushes, error reports and the like
v db                               # the tables
v db "SELECT local_due, status FROM doses ORDER BY due_at"
v logs                             # every request with its status
```

`v db` also writes, to reach a state no route reaches. An answer alone doesn't prove a change: read it back
as a person would, or from the database.

For example, a reminder from schedule to push: `clock` before the time, add a device and a medicine as `ana`,
`jobs`, `clock +61m`, `jobs`, then `sent`.

## The real AI

The model in a run is pretend, and it always understands. The real one guesses, so a change to what the AI reads or
answers (its instructions, field descriptions, schema or model) is checked with the product's own requests and the
real model:

```sh
ANTHROPIC_API_KEY=… v real-ai      # every case; or name some: v real-ai photo- say-puran
```

It takes about 20 seconds and 2 cents, prints each wrong answer, and saves them all under `.verify/real-ai/`. Read those
too: a check only finds what it looks for. It stops at $5 a month on one machine. Run one at a time, since the
account's limit on simultaneous requests is shared with the apps. The key can also come on stdin.

Answers vary. Run a case that fails a few more times, and compare with `main` before blaming the change. The cases are in
[Tastik's](../../../apps/tastik/server/real-ai.ts) and [Capshug's](../../../apps/capshug/mobile/real-ai.ts) `real-ai.ts`.
A wrong answer someone met becomes a case there. Tests check, without the model, that each case tells right from wrong.

## Afterwards

`v stop`. A rule worth keeping gets a test beside its code; this shows that the rule works through the real API
before and after you write it.

The products' parts are in `apps/<product>/server/verify.ts`. Something new the server sends or a new pretend
service joins there.
