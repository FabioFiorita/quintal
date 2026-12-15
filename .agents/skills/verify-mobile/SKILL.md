---
name: verify-mobile
description: Verify a product's phone app (Tastik or Capshug, chosen with --app) on an Android emulator with a development build, Metro and a bound agent-device command, in both languages and light and dark.
---

# Verify mobile

The phone apps ship on iPhone and iPad. Android doesn't ship, but the Android emulator on
Linux is the everyday check for what the phone app shares across platforms. Every local verification command
names the app with `--app <tastik|capshug>`; each app keeps its own runs under
`.verify/<app>-mobile`.

## Remote Android development build

Before reserving a remote x86_64 emulator, use the checkout's installed dependencies,
`gh` with Actions read access and `unzip`. Set `state` to the private run directory and choose a new file.

```sh
app=tastik # or capshug
apk="${state:?}/$app.apk"
sha256=$(node tooling/verify/development-apk.ts download "$app" "$apk") || exit 1
```

The command verifies the GitHub archive, then prints the APK checksum for installation.
Only a successful Android development APKs run on main with the same Expo native
fingerprint qualifies. If the artifact expired, run that workflow on main. If native
inputs changed on this branch, build locally. Never substitute an older client.
Use the remote environment's install, forwarding and cleanup steps with the same
product journeys below.

## Local Android emulator

Use an available Android emulator for shared behavior. In T3, `device_list` then
`device_open` returns a bound agent-device command. Set `TASTIK_MOBILE_SERIAL` or
`CAPSHUG_MOBILE_SERIAL` to its serial. If busy, choose another suitable Android
device and its matching driver or wait. Leave other runs alone. Use iOS for
Apple-specific behavior such as widgets, Siri and native glass.
Without a device, hand off the exact commit and journey for device verification
before opening the PR. Keep working on independent tasks while waiting.

`start` builds the development APK (the native build is skipped when the Expo native
fingerprint and emulator architecture match), installs it, forwards Metro's port
and starts Metro. Builds from every worktree take turns, and a build stops before it
starts when the machine has under 6 GB free or a one-minute load above 10; free memory
or wait, then rerun.

```sh
cli=.agents/skills/verify-mobile/cli.ts
app=capshug
run=$app-review
e=".verify/evidence/$run"
v() { node "$cli" --app "$app" "$@" --run "$run"; }
v doctor
v features
v start
printf '["%s"]' "<agent-device path from device_open>" > ".verify/$run-driver.json"
v bind ".verify/$run-driver.json"
v open
v snapshot
v screenshot "$e/home-en-light.png"
v integrations
v language pt-BR
v open
v scheme dark
v screenshot "$e/home-pt-br-dark.png"
v scheme light
v language en
v close
v stop
```

If Expo opens its development menu on first launch, use `v tap Close`. `open <path>`
opens a screen through the app's link scheme, such as `v open account`. `tap <label>`,
`type <label> <text>` and `wait <text>` drive the screen through the bound command.

`features` prints what the app's code defines: its screens, each language's titles, the
analytics events and the error report fields. Check the selected screens in English and
Brazilian Portuguese, light and dark. In development the app uses the local client and
integrations, and `integrations` prints what they recorded, read from the app's log.
Sign-in offers the store build's buttons, Google on Android and Apple and Google on
iPhone; with the local client, a build without their client IDs signs in a pretend person.
A build pointed at a server keeps the real sign-in, which needs the client IDs.

## Developer section

Development builds end Settings with a Developer section; release builds don't have it.
Open it with `v open account`. It switches the local client's state at once, with no
rebuild and no Metro restart: Free week, Yearly, Monthly, No end date (the state the app
starts in), Lapsed, New account, and Reset onboarding. Each app's page says what each one shows.

```sh
v open account
v tap Lapsed
v snapshot
```

## Apps

- [Tastik](tastik.md): the sample lists, the subscription states, preview builds and
  updates.
- [Capshug](capshug.md): the sample medicines, the subscription states and the feature
  map.

Keep screenshots and recordings outside the run directory.
