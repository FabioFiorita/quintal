---
name: verify-desktop
description: Verify a product's desktop app (Tastik or Porcelain, chosen with --app; Electron with the web app inside) with agent-browser over the window's debugging port, as a development build or as the packaged AppImage with PostHog blocked. On a Mac it also reads and uses the app's menu bar.
---

# Verify desktop

Run from the repository root after `pnpm install --frozen-lockfile`. The window runs headless, so no display
is needed, and the first run downloads the pinned Electron. Check on Linux, and use a [Mac](#on-a-mac) only for
what exists only there.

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

The commands work as in the [verify-web skill](../verify-web/SKILL.md), except `download`, which the
debugging port doesn't support; the desktop tests check that a download saves the same bytes.

- `open /<path>` opens a screen at `<scheme>://app/<path>`; Porcelain's scheme is `porcelain-v2`.
- `attempt-outside-navigation` tries to leave the app and open a window, and should print the address it
  stayed on.
- `deep-link <scheme>://<path>` launches the app a second time with the link, as Linux does. macOS
  uses `open-url`, which only a Mac can check.

## Nothing opens a real browser

Only `start --packaged` opens the real browser. On a machine someone uses, don't click Continue with Apple
or Google, Subscribe, or a web link there. Every other run records the address instead, and `opened` prints
them; open one in agent-browser when the flow continues there.

## The product's server

Each Tastik run has the real server beside the window, with accounts that exist only on this run and a stand-in for
Apple's and Google's pages. [Tastik's page](tastik.md) walks a sign-in. Porcelain's needs `start --server`.
[Porcelain's page](porcelain.md) connects to a made-up machine and says how to check this computer's daemon.

## Packaged builds

`start --packaged` runs the packaged AppImage with every PostHog host mapped to nowhere. `inspect` shows
which integrations the build carries, and `posthog` lists the requests it tried, each with status 0.

The Electron profile outlives `stop`: `start` with the same `--run` reopens it, and a new run ID starts
clean. On Ubuntu 23.10 and later, AppArmor blocks Electron's sandbox for the unpacked binary. The AppImage
works around it; the `tar.gz` needs `chrome-sandbox` owned by root with mode 4755.

## On a Mac

The same commands run a development copy there, with its own profile and a stand-in for the Keychain. It is
called Electron, so it can't be mistaken for the installed app. Its window opens on the person's screen behind what they
use. `--packaged` is for Linux.

```sh
v menu
v menu "Settings…"
```

`menu` prints the app's menus in the Mac's language, and `menu <item>` chooses one. It needs
`npm install -g agent-desktop`, and Accessibility allowed for the program that runs it.

For the rest of the system, such as an alert or the window's size, use agent-desktop itself with `--app Electron`. Run
`agent-desktop skills get desktop` first.

- **Don't read the menu bar with agent-desktop itself.** Its answer includes the Apple menu, with the names of the
  person's recent files.
- **It never takes the focus.** An item that opens a window, a shortcut and restoring a minimized window need it,
  so they are refused. Ask the person before you add `--headed`.
- **An "ok" isn't proof.** Zoom answers it and changes nothing while the window is in the back. Check with `inspect`.
