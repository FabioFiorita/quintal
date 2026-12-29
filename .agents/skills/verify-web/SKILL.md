---
name: verify-web
description: Verify a product's web app (Tastik or Porcelain, chosen with --app) on a disposable local Vite server with agent-browser, in both languages, light and dark, at desktop and phone widths, with the local analytics and error reporting.
---

# Verify web

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium binary is available, run
`pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-web/cli.ts
app=tastik
run=web-review   # a distinct ID per concurrent review
e=".verify/evidence/$run"
v() { node "$cli" --app "$app" "$@" --run "$run"; }
v doctor
v features
v start
v open /app/
v viewport 1280 900
v inspect
v screenshot "$e/home-en-1280.png"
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

`features` prints the starting points, each screen with its address and heading in each language, the
analytics events and the error report fields. `v open '/app/?start=<name>'` opens a starting point: the page
loads with the data that flow needs, on the screen it starts from or the nearest page with an address. Walk
the flow by hand from there. Reloading the page brings back its usual state. Open the affected screens in both languages at 1280 px and at 390 or 320 px, in light
and dark. `inspect` should show the page width equal to the viewport width. Check `console` and `errors`
before `stop`, which removes the run's state. `status` and `logs` diagnose a failed start.

- `click <role> <name>`, `fill <role> <name> <value>` and `wait <text>` use accessible roles and names. A
  password field has no textbox role, so use `fill-label <label> <value>`.
- agent-browser refuses to click controls whose touch area is widened with `::after` (radios, checkboxes,
  steppers). `choose <label>` picks a radio; focus the others and press Enter or Space.
- `offline on` / `offline off` cuts the page's connection, `record <path>` / `record stop` captures a video,
  and `throw` raises an uncaught error.
- `upload <label> <path>` takes a file of any size. `paste-file <path> <type>` and `drop-file <path> <type>`
  take up to 48 KiB, into the focused field or the middle of the open dialog. `download <label> <path>`
  saves what the control downloads, to compare with `sha256sum`.

The browser here is Chromium. In CI the browser tests also run in WebKit, Safari's engine.

For Porcelain, run `pnpm --filter @porcelain/web build` first and start with `v start --server`. That serves the
built app from a real daemon with made-up repositories, and removes both when it stops. `v open /start/<name>`
opens a starting point with the session already connected. It has no analytics, so skip `integrations`.
[ACCESS.md](../../../apps/porcelain/ACCESS.md#seeing-it-work) says how to see its account pages and a linked computer.

[Tastik's page](tastik.md) covers the first run, boards, AI and dictation, and `start --server` with main's
server and the Test Store.
