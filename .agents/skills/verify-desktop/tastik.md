# Verify Tastik desktop

Use `--app tastik` with the [verify-desktop skill](SKILL.md). `open /lists/<id>` reopens a list, and
`deep-link tastik://lists/<id>` hands one over as a second launch. The desktop app has no mic button.

A development run has the real server, sample lists, starting points (`open '/?start=<name>'`) and `ask`, as
[on the web](../verify-web/tastik.md). Subscribe records the checkout's address for `opened`. `v ask subscribe` and
**I already subscribed** then stand for a finished checkout.

## Sign in with Apple or Google

The app opens the server's start address in the person's browser, and the server's last page hands back
`tastik://sign-in?code=…&state=…`. Check it with agent-browser as the browser:

```sh
v start
v open /account
v click button 'Sign out'
v click button 'I already have an account'
v click button 'Continue with Google'
v wait 'Continue in your browser.'
v opened                                   # the start address the app recorded
s=desktop-browser
agent-browser --session "$s" open "<the recorded address>"
agent-browser --session "$s" snapshot      # the stand-in Google page
agent-browser --session "$s" click text=Continue
agent-browser --session "$s" screenshot "$e/browser-signed-in.png"
agent-browser --session "$s" get attr a.button href      # tastik://sign-in?code=…&state=…
v deep-link '<that tastik://sign-in link>'
v wait 'Your lists'
agent-browser --session "$s" close
v stop
```

Cancel on the stand-in page shows the app "Signing in didn't finish. Try again." once its link is handed
over, and Cancel in the app ends the wait at any time. The app ignores a sign-in link it didn't start. Pass
`deep-link` only links from this run's browser.

## Packaged builds

```sh
pnpm --filter @tastik/desktop package
v start --packaged
v inspect
v posthog
v stop
```

This build talks to `dev.tastik.fabiofiorita.com`, so it signs in to real accounts there. That server keeps
its email instead of sending it: use any `@example.com` address and
[read the link](../verify-mobile/SKILL.md#email-on-the-development-servers). The build keeps analytics in
memory, so `posthog` lists nothing. To check PostHog, package with
`pnpm --filter @tastik/desktop package:production`; `inspect` then shows `integrations: "posthog"`.

The sign-in token stays on disk only when the system keyring encrypts it. On a headless Linux host the
keyring is usually locked, so a restart signs out.

`pnpm --filter @tastik/desktop package --mac` builds an unsigned Apple silicon ZIP on Linux, and the DMG as
well on a Mac. Signing, notarization and Gatekeeper need a Mac.

## Updates

Only production Mac packages check GitHub; every other build says updates aren't available. `--releases`
turns updates on for Linux, and production and notarized packages refuse it. Serve a stand-in for the GitHub
release list (`tag_name`, `draft`, `prerelease`, and `assets` with `name` and `browser_download_url`) and each
release's files, then package against it:

```sh
pnpm --filter @tastik/desktop package --releases http://127.0.0.1:<port>/releases
```

1. Package a newer version from the same `dist/app` with
   `electron-builder --linux AppImage --publish never --config dist/electron-builder.json --config.extraMetadata.version=<newer>`.
   Serve its AppImage and `latest-linux.yml` under a `tastik-v<newer>` release. Put a newer release of another
   product, such as `capshug-v9.9.9`, first in the list; the app must ignore it.
2. `start --packaged` the older AppImage and let the download finish before opening `/account`. Quit, reopen
   and check the installed version. Repeat with **Restart now**.
3. For betas, package with `--version <version>-beta.1`, serve the next beta as a prerelease with
   `beta-linux.yml`, then offer the stable version with `latest-linux.yml`. Stable builds must ignore betas.

The updater starts the new AppImage without the run's arguments, so without the debugging port, the headless
switch or the run's profile. To see it, set `DISPLAY` to an Xvfb display, and set `XDG_CONFIG_HOME` to
`.verify/tastik-desktop/profiles` with `--run Tastik`, so its default profile is the run's. To keep the session
across the restart, start a private D-Bus session with an unlocked `gnome-keyring-daemon` and set
`XDG_CURRENT_DESKTOP=GNOME`. Chromium refuses a run folder whose path is too long for its socket, so use a
worktree at a short path. On a Mac, Squirrel installs the update, which only a signed build can check.
