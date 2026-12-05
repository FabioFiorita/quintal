---
name: verify-web
description: Verify a product's web app (Tastik, chosen with --app) on a disposable local Vite server with agent-browser, in both languages, light and dark, at desktop and phone widths, with the local analytics and error reporting.
---

# Verify web

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium
binary is available, run `pnpm --filter @quintal/tooling exec agent-browser install`.
Every command names the app with `--app <tastik>`; each app keeps its own runs under
`.verify/<app>-web`.

```sh
cli=.agents/skills/verify-web/cli.ts
app=tastik
run=web-review
e=".verify/evidence/$run"
v() { node "$cli" --app "$app" "$@" --run "$run"; }
v doctor
v features
v start
v open /app/
v viewport 1280 900
v inspect
v screenshot "$e/home-en-1280.png"
v integrations
v throw probe
v integrations
v open '/app/?verify-locale=pt-BR'
v viewport 390 900
v inspect
v scheme dark
v screenshot "$e/home-pt-br-390-dark.png"
v console
v errors
v stop
```

`features` prints what the app's code defines: each screen with its address and heading
in each language, the analytics events and the error report fields. Open each screen at
1280 px and at 390 or 320 px, in light and dark, and check that `inspect` shows the page
width equal to the viewport width. Check `v console` and `v errors` before stopping the
run.

The app picks its language from the browser; add `?verify-locale=pt-BR` (or `en`) to an
address to choose one. `scheme` switches between light and dark, `offline on` /
`offline off` cuts and restores the page's connection, `record <path>` / `record stop`
captures a video of a flow, and `throw` raises an uncaught error on the page.

`click <role> <name>`, `fill <role> <name> <value>` and `wait <text>` find elements by
their accessible role and name. `fill-label <label> <value>` fills a password field,
which has no textbox role. agent-browser refuses to click controls whose touch area is
widened with `::after` (radios, checkboxes, steppers): `choose <label>` picks a radio by
clicking its label, and the others are pressed through the browser tests, or focused and
pressed with Enter or Space.

Attachments: `upload <label> <path>` picks a file through the file input with that
`aria-label`, at any size. `paste-file <path> <type>` pastes a file into the focused
field, and `drop-file <path> <type>` drops one onto the middle of the open dialog; both
take files up to 48 KiB. `download <label> <path>` clicks the control with that
`aria-label` and saves what it downloads, so `sha256sum` can compare it with the
original.

The browser here is Chromium. Each app's browser tests also run in WebKit, Safari's
engine.

Use a distinct run ID for concurrent reviews; `stop` removes the run's state. Use
`status` and `logs` to diagnose startup failures.

## Apps

- [Tastik](tastik.md): the app under `/app/`, the local sign-in, kanban and row drags, AI
  and dictation, and `start --server` with main's server and the Test Store.

A new web app adds `<app>.ts` beside `tastik.ts` (its folder, features and the commands
only it needs), lists it in `cli.ts`, and adds its page here.

## Before the pull request

Run the [ui-review skill](../ui-review/SKILL.md) on every screen the change touches, as
the final pass: it renders each one with the commands above, across its states, and
cuts what people do not need.
