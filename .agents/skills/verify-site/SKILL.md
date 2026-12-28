---
name: verify-site
description: Verify a product's marketing site (Tastik, Capshug or Porcelain, chosen with --app) on a disposable local Worker with agent-browser, in both languages, light and dark, at desktop and phone widths.
---

# Verify site

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium binary is available, run
`pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-site/cli.ts
app=tastik        # or capshug, porcelain
run=site-review   # a distinct ID per concurrent review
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

`start` builds the site with the local integrations and serves it with `wrangler dev`. The build waits
behind other verify builds, needs 3 GB free and stops at a 3 GB cap. `status` and `logs` diagnose a failed
start, and `stop` removes the run.

`features` prints each language's pages and Markdown page, the headline, the prices, the analytics events
and the error report fields. Check the affected pages in both languages at 1280 px and at 390 or 320 px, in
light and dark. `inspect` should show the page width equal to the viewport width.

- Islands hydrate when they scroll into view, so `hydrated` grows as you scroll.
- A viewport taller than the screen, such as `v viewport 1280 3400`, captures the whole page.
- `integrations` shows `page_viewed` only once someone moves, taps, scrolls or types, because robots open pages and do
  nothing.
- To check a live site, open `/?count=no` first. That browser then sends no statistics, on the site and in Tastik's web
  app, until it opens `/?count=yes`. Errors are still reported.
- `call-to-action <place> <label>` presses a call to action (`header`, `hero`, `price`, `final` or `sticky`) without
  leaving the page and prints where it leads, so `integrations` still shows the click.
- `record <path>` / `record stop` captures a video, and `throw` raises an uncaught error.

Then follow the site's page: [Tastik](tastik.md), [Capshug](capshug.md) or [Porcelain](porcelain.md).
