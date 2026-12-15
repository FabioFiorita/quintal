---
name: verify-mobile
description: Prepare and verify Tastik or Capshug on mobile with local fixtures, feature maps, English and Brazilian Portuguese, light and dark.
---

# Verify mobile

Use Android for shared phone behavior and iOS for Apple-specific behavior such
as widgets, Siri and native glass. Use the available device tools. Keep each
run on its own device and ports. If busy, choose another suitable device or
wait. Hand off the commit and journey if verification is blocked.

Start with the feature map from the repository root:

```sh
app=capshug # or tastik
run=$app-review
v() { node .agents/skills/verify-mobile/cli.ts --app "$app" "$@" --run "$run"; }
v features
```

For a [remote Android device](remote.md), follow the environment's setup and
skip the local SDK steps. Both paths use the same product journeys below.

## Local Android emulator

Boot an emulator with Android Studio or your device tool. When several are
visible to ADB, set `TASTIK_MOBILE_SERIAL` or `CAPSHUG_MOBILE_SERIAL` to the
chosen serial. Run `v doctor` then `v start`. The launcher installs a compatible
development client, forwards the Metro port and starts Metro with local fixtures.

Use the returned package name and launch URL to cold-start the client with your
device tool, or open the installed development client and select the Metro URL.
`v status` repeats the details. If Expo shows its development menu, dismiss it
before checking the app. Keep Metro running until assets and evidence are saved.
Use `v language pt-BR` or `v language en`, then reopen. Read `v integrations`
for local events. Finish with `v stop` and release only your device.

### Optional agent-device controls

To use the CLI's UI shortcuts, bind a JSON array containing the executable and
its arguments for this device. Keep private configuration outside version control.

```sh
v bind "$driver_file"
v open
v snapshot
v screenshot ".verify/evidence/$run/home.png"
v scheme dark
v scheme light
v close
```

## Check the journey

`features` prints what the app's code defines: its screens, each language's titles, the
analytics events and the error report fields. Check the selected screens in English and
Brazilian Portuguese, light and dark. In development the app uses the local client and
integrations, and the app logs record integration events.
Sign-in offers the store build's buttons, Google on Android and Apple and Google on
iPhone; with the local client, a build without their client IDs signs in a pretend person.
A build pointed at a server keeps the real sign-in, which needs the client IDs.

## Developer section

Development builds end Settings with a Developer section; release builds don't have it.
Open Settings or use `v open account` with a bound driver. It switches the local client's state at once, with no
rebuild and no Metro restart: Free week, Yearly, Monthly, No end date (the state the app
starts in), Lapsed, New account, and Reset onboarding. Each app's page says what each one shows.

## Apps

- [Tastik](tastik.md): the sample lists, the subscription states, preview builds and
  updates.
- [Capshug](capshug.md): the sample medicines, the subscription states and the feature
  map.

Keep screenshots and recordings outside the run directory.
