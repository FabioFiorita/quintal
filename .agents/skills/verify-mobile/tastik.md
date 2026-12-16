# Verify Tastik mobile

Use `--app tastik` with the [verify-mobile skill](SKILL.md). The app opens on Lists.
`integrations` prints the analytics events, error reports, haptic taps and review
prompts the local integrations recorded.

## Subscription and onboarding states

Development builds start subscribed with the sample lists in
`apps/tastik/mobile/src/development.ts`. The Developer section at the end of Settings switches:

- **Subscription → Free week, Yearly, Monthly**: an App Store subscription in the
  yearly plan's free week (ending in 7 days), or on the yearly or monthly plan. Settings
  shows the plan, the day it renews or the free week ends, and Manage subscription.
- **Subscription → No end date**: the state the app starts in, like an old Pro purchase.
- **Subscription → Lapsed**: keeps the lists and ends the subscription. Lists says "Your
  lists are read-only until you subscribe." with Subscribe, which opens the paywall.
  Adding or checking off an item opens the paywall instead of saving, while sorting and
  Show completed still work.
- **Subscription → New account**: deletes every list and ends the subscription, like a
  new account. The app opens the paywall, or the first run's paywall step when this
  device left the first run at its account step. Buying a plan there (the local one
  charges nothing) opens the empty Lists.
- **Reset onboarding**: forgets where this device left the first run and restarts the
  app, which brings back the sample lists and the subscription. To walk the first run,
  sign out: the app opens on the welcome, whose Get started leads through the questions
  to Save your list and then the paywall.

To see RevenueCat's paywall instead of the local one, start Metro with
`EXPO_PUBLIC_REVENUECAT_KEY` set to the Test Store app's public key and
`EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE=true`; add
`EXPO_PUBLIC_REVENUECAT_PREVIEW_OFFERING=paywall_a_preview` to show an offering that
isn't current yet. Release builds always show the current offering.

## Dictation

The mic inside quick add and inside New list's Describe a list uses the local speech
adapter in development builds: each press hears "Oat milk" and adds it after what was
typed. The text stays in the field until Add or Create.

## Forms

New list, Edit list, New item, the item editor, Sharing and Account → Display name keep
their main button (Create, Save, Add, Invite, Continue) pinned at the bottom, above the
keyboard while typing; the fields scroll under it and the last field scrolls fully
above it. A thin line tops the bar while fields continue under it or the keyboard is
open, and goes away once everything fits above it. A failed save scrolls to its message at the end of the form. Stop sharing
and Leave stay with the members, and someone who can't invite sees no bar at the
bottom of Sharing. The import offer pins Bring them in, Try again or Continue the same way,
with Not now under the text. Renaming a tag and the display name asked before sharing open
as sheets at the height of their content, with Save under the field.

## Kanban

The sample Kitchen list is a Kanban board: To do, Doing and Done each sit under a heading
with their count. Each card starts with a stage circle where a Simple row has its tick box:
empty on To do, half filled on Doing, ticked on Done. Tapping it moves a To do card to Doing
and a Doing card to Done; on Done it isn't a button, and the item editor's Stage moves it back. In
My order, the default sort, every card in a stage with two or more has a handle and drags
within its own stage, never into another; another sort shows no handles. A kanban item in
the Weekend (Multi) list has the same circle.

## Lists from before the update

The Developer section's **Old app data** rows stand in for what Tastik 4 left on the
phone. Until a fixture is picked the app reads the phone itself, which on Android, and
on an iPhone without Tastik 4, holds nothing.

- **On this phone**: This phone, Tastik 4 lists (6 lists, 12 items, 3 tags and one
  list someone shared), Untidy Tastik 4 lists (rows that need cleaning: 12 change to
  fit), Mixed data (only the six supported lists are offered), No supported lists
  (normal onboarding when signed out, no import row in Settings) and No old app.
  Picking one forgets this phone's answer and restarts the app.
- **Fail the next import**: the next Bring them in fails as if the connection dropped;
  Try again sends it.
- **Forget this phone's answer**: brings the offer back at once, so an account that
  already brought its lists in shows that import instead.

Not now leaves a Bring in your lists row under Preferences in Settings; after an import, a Lists brought in row stays there for 30 days.

## Preview builds and updates

The iPhone preview is an EAS build with internal distribution (`eas.json` profile
`preview`) under the same bundle ID as every build, `com.fabiofiorita.Tastik`.
JavaScript-only changes ship as an over-the-air update to the `preview` channel; a
change to native modules or `app.config.ts` needs a new build. Run both from `apps/tastik/mobile` through the
`secret` skill:

```sh
secret expo -- pnpm build:ios --profile preview --non-interactive --no-wait
secret expo -- pnpm update:preview --message "What changed"
```

`build:ios` runs `tooling/release/build.ts`, the only way to start an iOS build. It turns
EAS capability sync off, so a build never changes the App ID, and refuses to start when the
build's entitlements differ from `tooling/release/apple-app-ids.ts`. An entitlement the App ID
doesn't hold yet waits for the owner to enable it in the Apple Developer portal. Set up iOS
credentials with `secret expo -- pnpm credentials:ios`, which also keeps sync off.

`update:preview` runs `tooling/release/ota.ts`. It refuses to publish when the code's
native fingerprint differs from the latest iOS preview build's, since the update would
reach no phone; make a new build first. The version number (`apps/tastik/contracts/src/app-version.json`),
contracts, wording and app code stay out of the fingerprint, so changing them needs no new
build; `pnpm release:check` fails if `app.config.ts` starts loading them.
