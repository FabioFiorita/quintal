---
name: verify
description: Prove a change by using the real product the way a person would, in Tastik, Capshug or Porcelain, on the web app, the marketing site, the desktop app, the phone or the server. Use it before a commit or pull request that changes what an app does or shows, to reproduce a bug, and to take the screenshot or recording a pull request needs.
---

# Verify

One command checks every product. Name the surface, the product and a run of your own:

```sh
on=web              # or site, desktop, mobile, server
app=tastik          # or capshug, porcelain
run=$app-review     # a different one for each concurrent review
e=".verify/evidence/$run"
v() { node .agents/skills/verify/cli.ts "$on" --app "$app" "$@" --run "$run"; }
v doctor
v features
v start
v stop
```

`v --help` lists every command. `features` prints the product's starting points, its screens with their titles in each
language, its analytics events and its error report fields. `stop` removes the run.

## Choose where

Read the surface's page, then the product's page beside it when there is one.

| What changed                                            | Where                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Rules: schedules, totals, permissions, plans, sync, AI  | [server](server.md), for every product. Then a screen only has to show it right |
| A web page or the marketing site                        | [web](web.md): `on=web` for Tastik and Porcelain, `on=site` for all three       |
| The desktop window, its menu, links, sign-in or updates | [desktop](desktop.md), for Tastik and Porcelain                                 |
| A phone screen, or something only a phone has           | [mobile](mobile.md), for all three                                              |

A change in shared code reaches each surface that shows it: check one product there fully, and look at the others.

## What counts as proof

- Take the path a person takes, from where they'd start, and show the end of it. Opening a screen proves nothing.
- Look at each changed screen in both languages, light and dark, at desktop and phone widths, and fix what looks
  wrong. Include the states the change touches, such as empty, long names, failed and offline.
- Check what the screen can't show: what was saved, sent and recorded.
- For a bug, see it fail before the fix and work after it.
