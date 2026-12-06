# Capshug

Capshug reminds people to take their medicines and keeps track of what they took. It reads a box, a prescription or a spoken sentence to add a medicine, shows each one as a blister pack that empties as doses are taken, and keeps stock, history and reports.

Verify with `--app capshug`: phone app changes on the Android emulator with the [verify-mobile skill](../../.agents/skills/verify-mobile/SKILL.md), and marketing-site changes with the [verify-site skill](../../.agents/skills/verify-site/SKILL.md). The server is checked with its specs. Before a UI pull request, run the [ui-review skill](../../.agents/skills/ui-review/SKILL.md) on each changed screen as the final pass.

## What Capshug is

- **Purpose.** Help people who take medicines every day, often many of them, take each dose on time and know when to refill. It replaces an earlier iPhone app as an update to the same App Store listing.
- **First release.**
  - The iPhone and iPad app, on iOS 27 or later.
  - The server under `/api`, on a Cloudflare Worker.
  - The marketing site (`site`), its own Worker that owns `capshug.fabiofiorita.com`, with the privacy policy and terms the App Store listing links to.
  - Android doesn't ship, but the Android emulator is the everyday check for the phone app during work.
- **UI style.** Capshug's own identity: violet with warm coral, the two-capsule heart, Outfit for headings and the system font for medicine names and doses. It becomes tokens in the phone app's theme. Where craft or unslop-ui (the references behind `ui-review`) disagree with it, the identity wins. Design each screen from its states (empty, loading, error, offline, long names, many medicines), each with a way out.
- **Done.** [checklist.md](checklist.md) lists every first-release feature with the scripted check that proves it. The release is done when every check passes on every surface its entry lists. Then the checklist is deleted.

The decisions that shape the code:

- **Hard paywall.** There is no free plan. A monthly plan costs US$5.99 (R$ 19,90 in Brazil), and a yearly plan costs US$39.99 (R$ 149,90) with a 7-day free trial. Until the owner switches the RevenueCat offering from the old weekly package to `$rc_monthly`, the purchases adapter still accepts `$rc_weekly`; delete the weekly period once it's switched. A lapsed subscriber keeps reading Today, Medicines, History and Reports; taking, adding and editing open the paywall, and reminders keep coming for the medicines already saved.
- **Reminders come from the server.** A cron job runs every minute and sends due reminders as pushes to every signed-in device. The phone schedules no dose notifications of its own, except AlarmKit alarms for alarm-mode medicines. Doses due at the same time share one reminder and, 30 minutes later, one follow-up. Taking a dose on one device clears its reminder on the others.
- **AI behind TanStack AI.** Adding a medicine with AI goes through one integration built on TanStack AI. Apple's on-device model is a free provider behind it, used where the iPhone supports it. A vendor model on the server is the fallback, and only server adds count against each account's monthly limit. The server uses Google's Gemini through `createGeminiModel` from `@quintal/ai/server`, which the privacy policy names; every check uses the local adapter. When the on-device provider ships, the policy's AI section changes with it.
- **Old data comes along.** The first release imports the earlier app's data from the phone into the account. The update never deletes the old files, so the import can run again.
- **Email.** Account email, such as password resets, comes from `Capshug <account@capshug.fabiofiorita.com>`. Support is `support@capshug.fabiofiorita.com`. Both go through Resend.
- **Critical alerts.** The app ID, which every build shares, has Apple's permission for critical alerts. The preview build turns them off, so they are tested through TestFlight.
- **Addresses.** Capshug lives at `capshug.fabiofiorita.com`, and development at `dev.capshug.fabiofiorita.com`. The site owns the production domain. The server has no production environment yet; when it gets one, it must claim `capshug.fabiofiorita.com/api/*` and `/.well-known/apple-app-site-association` with zone routes, which take precedence over the site's custom domain, as Tastik's does, before the site is deployed.
- **Privacy policy and terms.** `@capshug/i18n/legal` holds both documents, section by section, and its spec fails when a `privacy.*` or `terms.*` line isn't in one. The site shows every section. The phone app's privacy and terms screens still list their sections by hand; moving them to `@capshug/i18n/legal`, leaving out the sections marked `websiteOnly`, is the next step.
