# Verify Tastik desktop

Use `--app tastik` with the [verify-desktop skill](SKILL.md). The window shows the web
app at `tastik://app/<path>`; `open /lists/<id>` reopens a list, and
`deep-link tastik://lists/<id>` hands one over as a second launch.

```sh
v start
v click button 'New list'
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
v click button 'Sign in'                   # the signed-out app opens on the welcome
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
silicon on Linux, and the DMG as well on a Mac; there is no Intel build. Signing,
notarization and Gatekeeper need a Mac.
