# Web apps and marketing sites

`web` runs a product's web app on its real server, and `site` builds its marketing site and serves it with
`wrangler dev`. Both are driven with agent-browser. If no Chromium is available, run
`pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
v start
v open /app/                                 # or / on a site
v viewport 1280 900
v inspect
v screenshot "$e/home-en-1280.png"
v open '/app/?verify-locale=pt-BR'           # on a site, v click link Português
v viewport 390 900
v scheme dark
v inspect
v screenshot "$e/home-pt-br-390-dark.png"
v throw probe
v integrations
v console
v errors
v stop
```

In `inspect`, the page is as wide as the viewport. Check `console` and `errors` before `stop`. `status` and `logs`
diagnose a failed start.

- `click <role> <name>`, `fill <role> <name> <value>` and `wait <text>` use accessible roles and names. A
  password field has no textbox role, so use `fill-label <label> <value>`. `choose <label>` clicks a label.
- `record <path>` and `record stop` capture a video, and `throw` raises an uncaught error.
- `upload <label> <path>` takes a file of any size. `paste-file <path> <type>` and `drop-file <path> <type>`
  take up to 48 KiB, into the focused field or the middle of the open dialog. `download <label> <path>`
  saves what the control downloads, to compare with `sha256sum`.

The browser here is Chromium, and so is CI's for every web app. Only the shared packages' browser tests also run in WebKit, Safari's engine, in CI.

## A web app

`v open '/app/?start=<name>'` opens a starting point: the page loads with the data that flow needs, on the screen it
starts from or the nearest page with an address. Walk the flow by hand from there. `offline on` and `offline off` cut the
page's connection.

[Tastik](web/tastik.md) has its server, the first run, boards, AI and dictation, and the Test Store. Porcelain's `start`
builds the app and runs it with a linked computer and made-up repositories, so start again to see a change.
`v open /start/<name>` opens a starting point already signed in.

## A site

The build waits behind other verify builds, needs 3 GB free and stops at a 3 GB cap.

- Islands hydrate when they scroll into view, so `hydrated` grows as you scroll.
- A viewport taller than the screen, such as `v viewport 1280 3400`, captures the whole page.
- `integrations` shows `page_viewed` only once someone moves, taps, scrolls or types, because robots open pages and do
  nothing.
- `call-to-action <place> <label>` presses a call to action (`header`, `hero`, `price`, `final` or `sticky`) without
  leaving the page and prints where it leads, so `integrations` still shows the click.
- To check a live site, open `/?count=no` first. That browser then sends no statistics, on the site and in Tastik's web
  app, until it opens `/?count=yes`. Errors are still reported.

Then follow the site's page: [Tastik](site/tastik.md), [Capshug](site/capshug.md) or [Porcelain](site/porcelain.md).
