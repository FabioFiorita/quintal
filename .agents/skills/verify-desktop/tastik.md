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
