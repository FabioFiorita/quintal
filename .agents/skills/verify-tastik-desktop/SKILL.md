---
name: verify-tastik-desktop
description: Verify the Tastik desktop app (Electron with the web app inside) on Linux with agent-browser over the window's debugging port, as a development build or as the packaged AppImage with PostHog blocked.
---

# Verify Tastik desktop

Run from the repository root after `pnpm install --frozen-lockfile`. The window runs
headless (`--ozone-platform=headless`), so no display or `xvfb-run` is needed. The
verifier downloads the pinned Electron binary on first use.

```sh
cli=.agents/skills/verify-tastik-desktop/cli.ts
run=desktop-review
e=".verify/evidence/$run"
v() { node "$cli" "$@" --run "$run"; }
v doctor
v features
v start
v viewport 1100 760
v inspect
v fill textbox 'List name' Groceries
v click button 'Create list'
v wait 'Nothing here yet'
v screenshot "$e/list.png"
v open /nowhere
v inspect
v attempt-outside-navigation
v integrations
v console
v errors
v stop
```

`start` builds the web app into a development desktop bundle with the local
analytics and error reporting, and reports whether Electron's sandbox is
available on this host. `features` lists the web app's screens, which the
desktop window shows at `tastik://app/<path>`; `open /lists/<id>` reopens one.
`attempt-outside-navigation` tries to leave the app and open a new window, and
should print the address it stayed on.

To check a release build, package it and start it packaged:

```sh
pnpm --filter @tastik/desktop package
v start --packaged
v inspect
v posthog
v stop
```

The packaged run starts the AppImage with every PostHog host mapped to nowhere,
so nothing reaches the real project. `inspect` should show `integrations:
"posthog"`, and `posthog` lists the requests the app tried, each with status 0.
On Ubuntu 23.10 and later, AppArmor blocks Electron's sandbox for the unpacked
binary; the AppImage works around it, the `tar.gz` needs `chrome-sandbox` owned
by root with mode 4755.

`pnpm --filter @tastik/desktop package -- --mac` builds unsigned macOS zips for
Apple silicon and Intel on Linux. Signing and Gatekeeper need a Mac.
