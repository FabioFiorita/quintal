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
v click button 'New list'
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
`deep-link tastik://lists/<id>` launches the app a second time with the link, the
way the operating system hands one over, and the running window opens that list.
macOS delivers links through `open-url` instead, which only a Mac can check.
`upload`, `paste-file` and `drop-file` attach files as in the
[web verifier](../verify-tastik-web/SKILL.md). `download` doesn't work over the
debugging port; the desktop tests check that a download saves the same bytes.

To check a release build, package it and start it packaged:

```sh
pnpm --filter @tastik/desktop package
v start --packaged
v inspect
v posthog
v stop
```

The packaged build talks to the development server at `dev.tastik.fabiofiorita.com`, so
it signs in to real accounts there and sends real email. Use an address on
`tastik.fabiofiorita.com` and read the confirmation or reset link through Resend's
receiving API. Each run keeps its Electron profile in
`.verify/tastik-desktop/profiles/<run>`, which outlives `stop`. Running `start` again with the same `--run`
restarts the app with the same profile, and a new run ID starts clean. The app
keeps the sign-in token on disk only when the system keyring encrypts it. On a
headless Linux host the keyring is usually locked, Chromium falls back to its
fixed key, and the app keeps the token in memory, so a restart signs out there.

The packaged build is a development build: it keeps analytics and error reports
in memory, so `inspect` shows `integrations: "local"`, `integrations` prints what
they recorded, and `posthog` lists no requests. To check the PostHog
integration, package with `pnpm --filter @tastik/desktop package:production`
instead. The packaged run starts the AppImage with every PostHog host mapped to
nowhere, so nothing reaches the real project; `inspect` then shows
`integrations: "posthog"`, and `posthog` lists the requests the app tried, each
with status 0.
On Ubuntu 23.10 and later, AppArmor blocks Electron's sandbox for the unpacked
binary; the AppImage works around it, the `tar.gz` needs `chrome-sandbox` owned
by root with mode 4755.

`pnpm --filter @tastik/desktop package -- --mac` builds unsigned macOS zips for
Apple silicon and Intel on Linux. Signing and Gatekeeper need a Mac.

## Before the pull request

Run the [ui-review skill](../ui-review/SKILL.md) on every screen the change touches, as
the final pass: it renders each one with the commands above, across its states, and
cuts what people do not need.
