# Verify Tastik mobile

Use `--app tastik` with the [verify-mobile skill](SKILL.md). The app opens on Lists, subscribed, with
the sample lists in `apps/tastik/client/src/starting-points.ts`. `integrations` also prints haptic taps.

- **Lapsed**: Lists says they are read-only, with Subscribe. Adding or checking off an item opens the
  paywall instead of saving, while sorting and Show completed still work.
- **New account** opens the paywall; buying there opens the empty Lists.
- **Dictation**: each press of the mic in quick add or in New list's Describe a list hears "Oat milk"
  and adds it after what was typed. Nothing is sent or saved until Add or Send message.
- **Forms**: Stop sharing and Leave scroll with the members, and someone who can't invite sees no
  bottom bar on Sharing. Renaming a tag and the display name asked before sharing open as sheets at
  the height of their content.

## Kanban

The sample Kitchen list is a board, and a kanban item in the Weekend (Multi) list has the same stage
circle where a Simple row has its tick box. Tapping the circle moves To do → Doing → Done. On Done it
isn't a button, and the item editor's Stage moves the card back. Cards drag by a handle within their
own stage, only in My order and only with two or more cards in the stage.

## Lists from before the update

Developer → Old app data has these fixtures: **Tastik 4 lists** (6 lists, 12 items, 3 tags and one
list someone shared), **Untidy** (12 rows change to fit), **Mixed data** (offers only the six supported
lists) and **No supported lists** (normal onboarding when signed out, no import row in Settings).

## RevenueCat's paywall

To see it instead of the local one, start Metro with `EXPO_PUBLIC_REVENUECAT_KEY` set to the Test
Store app's public key and `EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE=true`. Add
`EXPO_PUBLIC_REVENUECAT_PREVIEW_OFFERING=paywall_a_preview` to show an offering that isn't current
yet. Release builds always show the current offering.
