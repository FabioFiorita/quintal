# Verify Tastik mobile

Use `--app tastik` with the [verify-mobile skill](SKILL.md). The app opens on Lists.
`integrations` prints the analytics events, error reports, haptic taps and review
prompts the local integrations recorded.

## Subscription and onboarding states

Development builds start subscribed with the sample lists in
`apps/tastik/mobile/src/development.ts`. The Developer section in Account switches:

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

## Lists from before the update

The Developer section's **Old app data** rows stand in for what Tastik 4 left on the
phone. Until a fixture is picked the app reads the phone itself, which on Android, and
on an iPhone without Tastik 4, holds nothing.

- **On this phone**: This phone, Tastik 4 lists (6 lists, 12 items, 3 tags and one
  list someone shared), Untidy Tastik 4 lists (rows that need cleaning: 12 change to
  fit), Skipped the move to Tastik 4 (lists wait on the phone; nothing is sent) and No
  old app. Picking one forgets this phone's answer and restarts the app, which opens
  the offer before anything else.
- **Fail the next import**: the next Bring them in fails as if the connection dropped;
  Try again sends it.
- **Forget this phone's answer**: brings the offer back at once, so an account that
  already brought its lists in shows that import instead.

Not now leaves a row under From before the update in Account.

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

`update:preview` runs `tooling/release/ota.ts`. It refuses to publish when the code's
native fingerprint differs from the latest iOS preview build's, since the update would
reach no phone; make a new build first.
