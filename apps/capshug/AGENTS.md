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

- **Hard paywall.** There is no free plan. A monthly plan costs US$3.99 (R$ 19,90 in Brazil), and a yearly plan costs US$19.99 (R$ 79,99) with a 7-day free trial. A lapsed subscriber keeps reading Today, Medicines, History and Reports; taking, adding, editing, pausing and deleting medicines open the paywall. Dose reminders keep coming for 30 days after the plan ends, then stop until they subscribe again; nothing is deleted.
- **Reminders come from the server.** A cron job runs every minute and sends due reminders as pushes to every signed-in device. The phone schedules no dose notifications of its own, except AlarmKit alarms for alarm-mode medicines. Doses due at the same time share one reminder and, 30 minutes later, one follow-up. Taking a dose on one device clears its reminder on the others.
- **AI: Apple's model first, the server as fallback.** Adding a medicine with AI tries Apple's on-device model first on an iPhone that supports Apple Intelligence, as one provider behind the same AI integration (checklist PLT-15): typed and spoken adds run on Apple's model, and photos go through the phone's text recognition and then Apple's model. When Apple's model is unavailable, fails, or leaves the name or the times empty, the add goes to the server, which uses `createGeminiModel` from `@quintal/ai/server` (Google Gemini Flash, which the privacy policy names); every server request counts against the account's monthly limit. The Apple part isn't built yet, so today every add goes to the server. Development builds and checks use the local adapter.
- **Old data comes along.** The first release imports the earlier app's data from the phone into the account. The update never deletes the old files, so the import can run again.
- **Email.** Account email, such as password resets, comes from `Capshug <account@capshug.fabiofiorita.com>`. Support is `support@capshug.fabiofiorita.com`. Both go through Resend.
- **Critical alerts.** The app ID, which every build shares, has Apple's permission for critical alerts. The preview build turns them off, so they are tested through TestFlight.
- **Addresses.** Capshug lives at `capshug.fabiofiorita.com`, and development at `dev.capshug.fabiofiorita.com`. The site owns the production domain. The server's production environment claims `capshug.fabiofiorita.com/api/*`, `/.well-known/apple-app-site-association` and `/reset-password*` with zone routes, which take precedence over the site's custom domain, as Tastik's does. It deploys only through the release workflow, before the site and after its Worker secrets are set; the [release skill](../../.agents/skills/release/SKILL.md) has the procedure and the way back.
- **Privacy policy and terms.** `@capshug/i18n/legal` holds both documents, section by section, and its spec fails when a `privacy.*` or `terms.*` line isn't in one. The site shows every section, and the phone app's privacy and terms screens show every section not marked `websiteOnly`. Both fill in `{{email}}` and `{{server}}` with `legalWriter`.
