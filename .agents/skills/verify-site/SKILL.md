---
name: verify-site
description: Verify a product's marketing site (Tastik or Capshug, chosen with --app) on a disposable local Worker with agent-browser, in both languages, light and dark, at desktop and phone widths.
---

# Verify site

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium
binary is available, run `pnpm --filter @quintal/tooling exec agent-browser install`.
Every command names the site with `--app <tastik|capshug>`; each site keeps its own runs under
`.verify/<app>-site`.

```sh
cli=.agents/skills/verify-site/cli.ts
app=tastik
run=site-review
e=".verify/evidence/$run"
v() { node "$cli" --app "$app" "$@" --run "$run"; }
v doctor
v features
v start
v open /
v viewport 1280 900
v inspect
v screenshot "$e/en-1280.png"
v throw probe
v click link Português
v viewport 390 900
v inspect
v screenshot "$e/pt-br-390.png"
v scheme dark
v viewport 320 900
v inspect
v screenshot "$e/pt-br-320-dark.png"
v console
v errors
v stop
```

`start` builds the site with Astro into the run, using the local integrations, and
serves it with `wrangler dev`. The build waits its turn behind other verify builds, needs
3 GB free and stops at a 3 GB cap. `features` prints what the site's code
defines: each language's pages and Markdown page, the headline, the prices, the analytics
events and the error report fields. Check the selected pages in both
languages at 1280 px and at 390 or 320 px, in light and dark.
`v inspect` should show the page width equal to the viewport width.
Islands hydrate when they scroll into view, so `hydrated` grows as you scroll. Check
`v console` and `v errors` before stopping the run.

`scheme` switches between light and dark, `record <path>` / `record stop` captures a
video, and `throw` raises an uncaught error on the page. `call-to-action <place> <label>`
presses a landing page's call to action (`hero`, `price`, `final` or `sticky`) without
leaving the page and prints where it leads, so `integrations` still shows the click it
recorded. A viewport taller than the
screen, such as `v viewport 1280 3400`, captures the whole page in one screenshot.

Use a distinct run ID for concurrent reviews. The run directory holds Astro's
build, Wrangler state and the browser profile, and `stop`
removes it. Use `status` and `logs` to diagnose startup failures.

## Sites

- [Tastik](tastik.md): the playable list, the kanban drag and the local integrations.
- [Capshug](capshug.md): the App Store links, the legal pages and the local integrations.

A new site adds `<app>.ts` beside `tastik.ts`, lists it in `cli.ts`, and adds its page
here.
