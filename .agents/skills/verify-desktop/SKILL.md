---
name: verify-desktop
description: Verify a product's desktop app (Tastik, chosen with --app; Electron with the web app inside) on Linux with agent-browser over the window's debugging port, as a development build or as the packaged AppImage with PostHog blocked.
---

# Verify desktop

Run from the repository root after `pnpm install --frozen-lockfile`. The window runs
headless (`--ozone-platform=headless`), so no display or `xvfb-run` is needed. The
verifier downloads the pinned Electron binary on first use. Every command names the app
with `--app <tastik>`; each app keeps its own runs under `.verify/<app>-desktop`.

```sh
cli=.agents/skills/verify-desktop/cli.ts
app=tastik
run=desktop-review
e=".verify/evidence/$run"
v() { node "$cli" --app "$app" "$@" --run "$run"; }
v doctor
v features
v start
v viewport 1100 760
v inspect
v screenshot "$e/home.png"
v open /nowhere
v inspect
v attempt-outside-navigation
v integrations
v console
v errors
v stop
```

`start` builds the web app into a development desktop bundle with the local analytics
and error reporting, and reports whether Electron's sandbox is available on this host.
`features` lists the web app's screens, which the desktop window shows at
`<app>://app/<path>`; `open /<path>` opens one. `attempt-outside-navigation` tries to
leave the app and open a new window, and should print the address it stayed on.
`deep-link <app>://<path>` launches the app a second time with the link, the way the
operating system hands one over, and the running window opens it. macOS delivers links
through `open-url` instead, which only a Mac can check. `click`, `fill`, `upload`,
`paste-file` and `drop-file` work as in the [verify-web skill](../verify-web/SKILL.md).
`download` doesn't work over the debugging port; the desktop tests check that a download
saves the same bytes.
`scheme light|dark` and `record <path|stop>` work as in the verify-web skill.

## Nothing opens a real browser

An unpackaged app (the tests and every `start` without `--packaged`) never opens the
system browser. Each address it would have opened, such as a sign-in page or a Privacy
link, is added to `opened-in-browser.txt` in the run's profile, and `opened` prints them.
Open such an address in agent-browser yourself when the flow continues there.

Only a packaged build opens the real browser. On a machine someone uses, don't click
Continue with Apple or Continue with Google, Subscribe, or a web link in `start --packaged`.

## With the product's test server

`start --server` builds the app against the product's test server on a free local port
and runs it alongside the window, so the app signs in to accounts that exist only on this
run. Apple's and Google's pages are replaced by a stand-in page on that server, so the
browser half of a sign-in runs in headless agent-browser with no real account. The
[app's page](tastik.md) shows the steps.

## Packaged builds

`start --packaged` runs the app's packaged AppImage instead, with every PostHog host
mapped to nowhere, so nothing reaches the real project. `inspect` then shows which
integrations the build carries, and `posthog` lists the requests the app tried, each
with status 0 when the build sends to PostHog.

Each run keeps its Electron profile in `.verify/<app>-desktop/profiles/<run>`, which
outlives `stop`. Running `start` again with the same `--run` restarts the app with the
same profile, and a new run ID starts clean. On Ubuntu 23.10 and later, AppArmor blocks
Electron's sandbox for the unpacked binary; the AppImage works around it, the `tar.gz`
needs `chrome-sandbox` owned by root with mode 4755.

## Apps

- [Tastik](tastik.md): creating a list, packaging for the development server or for
  production, the sign-in token and macOS builds.
