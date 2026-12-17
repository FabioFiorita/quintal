# Verify Tastik desktop

Use `--app tastik` with the [verify-desktop skill](SKILL.md). The window shows the web
app at `tastik://app/<path>`; `open /lists/<id>` reopens a list, and
`deep-link tastik://lists/<id>` hands one over as a second launch.

```sh
v start
v click button 'New list'
v click button 'Name it'
v fill textbox 'Name' Groceries
v click button 'Create'
v wait 'Nothing here yet'
v screenshot "$e/list.png"
v stop
```

## Sign in with Apple or Google on the Mac

The Mac app signs in through the person's own browser. The app opens the server's
`/api/auth/desktop-sign-in/start` there, the browser goes through Apple or Google, and
the server's last page hands the app `tastik://sign-in?code=…&state=…`. The app trades
that code for its session in the main process. Check it with `--server`, with agent-browser
as the browser:

```sh
v start --server
v click button 'I already have an account'   # the signed-out app opens on the welcome
v click button 'Continue with Google'
v wait 'Continue in your browser.'
v opened                                   # the start address the app recorded
s=desktop-browser
agent-browser --session "$s" open "<the recorded address>"
agent-browser --session "$s" snapshot      # the stand-in Google page
agent-browser --session "$s" click "<Continue>"
agent-browser --session "$s" screenshot "$e/browser-signed-in.png"
agent-browser --session "$s" get attr a.button href      # tastik://sign-in?code=…&state=…
v deep-link '<that tastik://sign-in link>'   # how macOS hands it to the app
v wait 'Your lists'
agent-browser --session "$s" close
v stop
```

The stand-in page has an Email field (`ana@example.com` unless changed), Continue and
Cancel. Cancel shows the app "Signing in didn't finish. Try again." once its link is
handed over, and Cancel in the app ends the wait at any time. A `tastik://sign-in` link
the app didn't start is ignored. Pass `deep-link` only links from this run's browser.
The test server counts every account as subscribed, so a sign-in lands on Your lists;
the welcome's Save your list step shows the same two buttons.

The signed Mac build delivers `tastik://` through `open-url` and opens the real browser,
which only a Mac can check.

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
receiving API. The app keeps the sign-in token on disk only when the system keyring
encrypts it. On a headless Linux host the keyring is usually locked, Chromium falls
back to its fixed key, and the app keeps the token in memory, so a restart signs out
there.

The packaged build is a development build: it keeps analytics and error reports in
memory, so `inspect` shows `integrations: "local"`, `integrations` prints what they
recorded, and `posthog` lists no requests. To check the PostHog integration, package
with `pnpm --filter @tastik/desktop package:production` instead; `inspect` then shows
`integrations: "posthog"`, and `posthog` lists the requests the app tried, each with
status 0.

`pnpm --filter @tastik/desktop package --mac` builds an unsigned macOS ZIP for Apple
silicon on Linux, and the DMG as well on a Mac, with `latest-mac.yml` listing the ZIP;
there is no Intel build. Signing, notarization and Gatekeeper need a Mac.

## Updates

Account shows the running version and its update. Only production Mac packages check
GitHub; Linux, a development run and `pnpm --filter @tastik/desktop package` say
updates aren't available. `--releases` turns updates on for Linux too, and production
and notarized packages refuse it. To check updating, serve a stand-in for the GitHub
release list (`tag_name`, `draft`, `prerelease`, and `assets` with `name` and
`browser_download_url`) and each release's files, then package against it:

```sh
pnpm --filter @tastik/desktop package --releases http://127.0.0.1:<port>/releases
```

Package a newer version from the same `dist/app` with `electron-builder --linux AppImage
--publish never --config electron-builder.json --config.extraMetadata.version=<newer>`
and serve its AppImage and `latest-linux.yml` under a `tastik-v<newer>` release. Put a
newer release of another product, such as `capshug-v9.9.9`, at the top of the list; the
app must ignore it. `start --packaged` the older AppImage and verify a download before
opening `/account`. Quit normally, then reopen and check the installed version. Repeat
with **Restart now**. For beta builds, package with `--version <version>-beta.1`, serve
the next numbered beta as a prerelease with `beta-linux.yml`, then offer the stable
version with `latest-linux.yml`. Stable builds must ignore betas.

The AppImage updater replaces the AppImage and starts the new one without the run's
arguments, so it opens without the debugging port, the headless switch or the run's
profile. Run with `DISPLAY` set to an Xvfb display to see it, and with
`XDG_CONFIG_HOME` set to `.verify/tastik-desktop/profiles` and `--run Tastik`, so its
default profile is the run's. To keep the session across the restart, start a private
D-Bus session with an unlocked `gnome-keyring-daemon` and set
`XDG_CURRENT_DESKTOP=GNOME`. Chromium refuses a run folder whose path is too long for
its socket, which a deep worktree path can be; check out a worktree at a short path for
this. On a Mac, Squirrel installs the update instead, which only a signed build can
check.
