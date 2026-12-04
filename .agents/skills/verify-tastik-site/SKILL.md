---
name: verify-tastik-site
description: Verify the Tastik site on a disposable local Worker with agent-browser, in both languages, light and dark, at desktop and phone widths, including the playable list and the kanban drag.
---

# Verify Tastik site

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium
binary is available, run `pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-tastik-site/cli.ts
run=site-review
e=".verify/evidence/$run"
v() { node "$cli" "$@" --run "$run"; }
v doctor
v features
v start
v open /
v viewport 1280 900
v inspect
v screenshot "$e/en-1280.png"
v integrations
v choose Kanban
v board
v drag "Order the sink" done
v card "Paint the ceiling"
v press Space
v press ArrowRight
v press Space
v board
v throw probe
v integrations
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

`drag` presses the mouse on a card and moves it in steps into a column (`todo`,
`doing` or `done`), the way a person drags. `card` focuses a card for the keyboard
path. `board` prints each column's cards. The run builds with the local integrations:
`integrations` prints what analytics and error reporting recorded, and `throw`
raises an uncaught error on the page. `scheme` switches between light and dark.
A viewport taller than the screen, such as `v viewport 1280 3400`, captures the
whole page in one screenshot.

Use a distinct run ID for concurrent reviews. The run directory holds a copy of
the source, Astro's build, Wrangler state and the browser profile, and `stop`
removes it. Use `status` and `logs` to diagnose startup failures.

`features` prints what the site's code defines: each language's pages and
Markdown page, the headline, every kind of list with its example rows, the
prices, the analytics events and the error report fields. Check each one at
1280 px and at 390 or 320 px, in light and dark. `v inspect` should show the
page width equal to the viewport width. Islands hydrate when they scroll into
view, so `hydrated` grows as you scroll. Check `v console` and `v errors` before
stopping the run.

## Before the pull request

Run the [ui-review skill](../ui-review/SKILL.md) on every screen the change touches, as
the final pass: it renders each one with the commands above, across its states, and
cuts what people do not need.
