# Capshug

Capshug helps people who take several medicines every day know what to take and
when to refill. It ships as an update to the existing App Store listing. Preserve
the old app’s files so people can retry an import. See the [release checklist](checklist.md)
for supported imports and the deferred 4.x decision (IMP-3).

- Keep the violet and warm coral palette, two-capsule heart, Outfit headings and
  system font for medicine names and doses. This identity takes precedence over
  generic UI guidance. Design for long names and many medicines from the start.
- Keep medicine data processing consistent with the privacy policy. Apple's model
  runs on Private Cloud Compute, never on device. Check the
  [reading tests](client/src/features/drafts/read-medicines.spec.ts) and
  [legal copy](i18n/src/legal.ts) together when changing providers.
- Use the checklist to distinguish shared phone behavior from checks that need
  iOS or a real device. Preview builds disable critical alerts. Verify those
  through TestFlight on an iPhone.
- The site owns the domain and hosts the legal pages linked from the App Store.
  Follow the [release workflow](../../.agents/skills/release/SKILL.md). Set the server
  secrets before deploying the server, then the site.
