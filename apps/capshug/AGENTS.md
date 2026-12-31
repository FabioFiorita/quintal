# Capshug

Capshug helps people who take several medicines every day know what to take and when to refill. It ships as
an update to the existing App Store listing, so keep the old app's files: people can retry an import. The
[release checklist](checklist.md) has the supported imports and the deferred 4.x decision (IMP-3).

- Keep the violet and warm coral palette, the two-capsule heart, Outfit headings and the system font for
  medicine names and doses. This identity takes precedence over generic UI guidance. Design for long names and
  many medicines from the start.
- How medicine data is processed must match the privacy policy. When changing providers, check the
  [reading tests](client/src/features/drafts/draft-medicines.spec.ts) and [legal copy](i18n/src/legal.ts) together.
- Capshug Preview disables critical alerts, so verify those through TestFlight on an iPhone. The checklist marks
  which checks need iOS or a real device.
- The site owns the domain and hosts the legal pages the App Store links to. Set the server's secrets, deploy
  the server, then the site, as the [release skill](../../.agents/skills/release/SKILL.md) says.
