---
name: verify-mobile
description: Prepare and verify Tastik, Capshug or Porcelain on mobile with local fixtures, feature maps, English and Brazilian Portuguese, light and dark.
---

# Verify mobile

Split the checks before reserving a device:

1. **Business logic** (schedules, stock, totals, permissions, sync rules) is proven by server or
   client tests. It needs no device.
2. **Shared behavior and UI** (JavaScript, copy, layout, state, both languages, light and dark) is checked
   on the Android emulator.
3. **What exists only on iOS** is checked on an iOS Simulator: widgets, Siri, Spotlight, AlarmKit, native
   glass, navigation bars and tabs, iOS pickers, the iPad layout, the app's Apple entitlements, Apple's
   native sign-in, StoreKit purchases, and reading the old app's data from the phone. The screens around
   them, such as the paywall and the import offer, are shared.

Needing iOS for one check doesn't move the others there, and neither does an upcoming release. The Mac
that runs the simulators is easily overloaded, so use one simulator at a time, check only the iOS part and release it
before going back to Android. In the PR, name the iOS-only feature behind each simulator run.

Give each run its own device and ports. If every Android device is busy, wait or hand off the commit and the
journey to check. A free simulator isn't a substitute.

```sh
app=capshug # or tastik, porcelain
run=$app-review
v() { node .agents/skills/verify-mobile/cli.ts --app "$app" "$@" --run "$run"; }
v features
```

`features` prints the app's starting points, its screens and their titles in each language, the analytics
events and the error report fields. Check the affected screens in English and Brazilian Portuguese, light and dark, then the
app's page: [Tastik](tastik.md), [Capshug](capshug.md) or [Porcelain](porcelain.md).

## Local Android emulator

For a remote device, follow [remote.md](remote.md) instead. With several emulators visible to ADB, set
`TASTIK_MOBILE_SERIAL`, `CAPSHUG_MOBILE_SERIAL` or `PORCELAIN_MOBILE_SERIAL`. `v doctor`, then `v start`, installs a compatible
development client, forwards the port and starts Metro with local fixtures.

Cold-start the client with the package name and launch URL it returns (`v status` repeats them): the
client crashes when a running app receives its launch link. Dismiss Expo's development menu if it
shows. `v language pt-BR` (or `en`) needs a reopen. `v integrations` prints the events, error reports and
review prompts recorded so far. Save evidence outside the run directory, then `v stop` and release only
your device.

To use the CLI's UI shortcuts, bind a JSON array with the agent-device executable and its arguments for
this device, kept outside version control:

```sh
v bind "$driver_file"
v open
v snapshot
v screenshot ".verify/evidence/$run/home.png"
v scheme dark
v scheme light
v close
```

## Starting points

A starting point restarts the app with the data a flow needs and opens its first screen, such as a
medicine's page right before archiving it. It does nothing past that: walk the flow by hand from there.
`features` lists them all with what to look at.

```sh
v open start/archive-medicine   # by name, with the app already open
v open start                    # the list, to choose on the phone
```

A person opens the same list from Settings, Starting points, or from Expo's development menu, which also
works signed out. Each one takes about eight seconds, and a link sent before the app finishes opening
is lost. On an emulator with little memory, relaunch the app every few points, or they get slower. A
starting point resets this phone's sample data, first run and old app choice, and restarting the app
brings the usual samples back. They need the local client, so a build pointed at a server has none.

Expo's floating tools button covers the top right corner, where pages keep ⋯. Its menu hides it, under
Tools button.

They are in `mobile/src/starting-points.ts` for Capshug and Porcelain, and for Tastik in
`apps/tastik/client/src/starting-points.ts`, with the phone's own in `apps/tastik/mobile/src/starting-points.ts`.
A change that adds a flow, or a state that takes steps to reach, adds its starting point there. Keep steps
and checks out of them: those belong in tests.

## Developer section

Tastik's and Capshug's development builds use the local client and end Settings (`v open account`) with a Developer section.
It switches state in place, for a change in the middle of a flow:

- **Subscription**: Free week, Yearly and Monthly show the plan, its date and Manage subscription in
  Settings. No end date is where the app starts, like an old Pro purchase. Lapsed keeps the data and
  ends the subscription. New account deletes the data too and opens the paywall, or the first run
  where this device left it. The local paywall charges nothing.
- **Old Pro purchase in the store**: ends the subscription and leaves a purchase for Restore purchases
  to find.
- **Reset onboarding**: forgets where this device left the first run and restarts the app, which brings
  back the samples and the subscription. To walk the first run, sign out.
- **Old app data**: what the old app left on the phone. This phone reads the device, which holds nothing
  on Android. Picking a fixture forgets this phone's answer and restarts on the import offer. Fail the
  next import drops the connection once, so Try again sends it. Forget this phone's answer brings the
  offer back, and an account that already imported sees that import instead. Not now leaves a Bring in
  row under Preferences in Settings, and an import leaves a Brought in row there for 30 days.

A build without Apple's or Google's client IDs signs in a pretend person. A build pointed at a server
needs the real IDs.

## Email on the development servers

Preview builds and packaged desktop builds use the development servers. Those servers, and a local
`wrangler dev`, keep each email in their own database for a week and send nothing. Sign up with any
`@example.com` address and read the newest email for it:

```sh
app=capshug # or tastik
pnpm --filter "@$app/server" exec wrangler d1 execute DB --env development --remote \
  --command "SELECT subject, text FROM kept_emails WHERE recipient = 'ana@example.com' ORDER BY id DESC LIMIT 1"
```

For a local server, use `--local` in place of `--env development --remote`. Without Wrangler's credentials, run
the same query on the `<product>-development` database through the Cloudflare connector.

## Forms in both apps

The main button stays pinned at the bottom, above the keyboard while typing, and the last field scrolls
fully above it. A thin line tops the bar only while fields continue under it or the keyboard is open. A
failed save shows its message right above the button.
