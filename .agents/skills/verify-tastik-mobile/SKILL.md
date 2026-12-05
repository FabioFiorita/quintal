---
name: verify-tastik-mobile
description: Verify the Tastik mobile app on an Android emulator with a development build, Metro and a bound agent-device command, in both languages and light and dark.
---

# Verify Tastik mobile

Android on Linux. Open an emulator in T3's Device panel first (`device_list`, then
`device_open`); it boots the emulator and returns an agent-device command bound to it.
With more than one emulator booted, set `TASTIK_MOBILE_SERIAL` to the one you opened.
`start` builds the development APK (the native build is skipped when the lockfile,
`app.config.ts` and `package.json` are unchanged), installs it, forwards Metro's port
and starts Metro. The build refuses to start above a one-minute load of 10.

```sh
cli=.agents/skills/verify-tastik-mobile/cli.ts
run=mobile-review
e=".verify/evidence/$run"
v() { node "$cli" "$@" --run "$run"; }
v doctor
v features
v start
printf '["%s"]' "<agent-device path from device_open>" > ".verify/$run-driver.json"
v bind ".verify/$run-driver.json"
v open
v snapshot
v screenshot "$e/lists-en-light.png"
v integrations
v language pt-BR
v open
v scheme dark
v screenshot "$e/lists-pt-br-dark.png"
v scheme light
v language en
v close
v stop
```

If Expo opens its development menu on first launch, use `v tap Close`.

`features` prints what the app's code defines: its screens, each language's titles,
the analytics events and the error report fields. Check each screen in English and
Brazilian Portuguese, light and dark. In development the app uses the local
integrations: `integrations` prints the analytics events, error reports, haptic
taps and review prompts it recorded, read from the app's log.

Keep screenshots and recordings outside the run directory, and attach them to the PR
with `gh pr create --attach`; never commit them.

## Subscription and onboarding states

Development builds start subscribed with the sample lists in
`apps/tastik/mobile/src/development.ts`, and end Account with a Developer section;
release builds don't have it. Open it with `v open account`. It switches the local
client's state at once, with no rebuild and no Metro restart:

- **Subscription → Subscribed**: the state the app starts in.
- **Subscription → Lapsed**: keeps the lists and ends the subscription. Lists says "Your
  lists are read-only until you subscribe." with Subscribe, which opens the paywall.
  Adding or checking off an item opens the paywall instead of saving, while sorting and
  Show completed still work.
- **Subscription → New account**: deletes every list and ends the subscription, like a
  new account. The app opens the first-run onboarding if this device hasn't finished it,
  otherwise the paywall. Buying a plan on the paywall (the local one charges nothing)
  opens the empty Lists.
- **Reset onboarding**: forgets that this device finished onboarding and restarts the
  app, which brings back the sample lists and the subscription. Choose New account after
  it to walk onboarding again.

```sh
v open account
v tap Lapsed
v snapshot
```

## Preview builds and updates

The iPhone preview is an EAS build with internal distribution (`eas.json` profile
`preview`) under the same bundle ID as every build, `com.fabiofiorita.Tastik`.
JavaScript-only changes ship as an over-the-air update to the `preview` channel; a
change to native modules or `app.config.ts` needs a new build. Run both from `apps/tastik/mobile` through the
`secret` skill:

```sh
secret expo -- eas build --platform ios --profile preview --non-interactive --no-wait
secret expo -- pnpm update:preview --message "What changed"
```

## Before the pull request

Run the [ui-review skill](../ui-review/SKILL.md) on every screen the change touches, as
the final pass: it renders each one with the commands above, across its states, and
cuts what people do not need.
