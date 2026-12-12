# Tastik

Tastik is a calm place for lists without deadlines. It sits alongside a task manager.
Keep dates off lists and treat attachments, such as screenshots on a project item, as
part of the list.

## Design and ownership

- Use the shadcn/ui preset `b1G4EpcTQ` on UI SDK with Lucide icons. Keep Tastik's
  crisper corners in the [web theme](web/src/theme.css). The site shares that theme
  and adds only what it needs. Follow the system appearance.
- Add components with `pnpm shadcn:add <component>`. Build missing pieces in the
  app's `src/ui` with the same tokens. Shared web controls go in `@quintal/ui/web`.
- Change shared sign-in and account behavior and test it in
  [auth](../../packages/auth/src). Tastik's screen tests cover its own wording,
  hooks, navigation and rows. Pass `onboardingLeftAt` to resume a first-run test
  partway through.

## Shipping and verification

- The [first-release checklist](checklist.md) covers the journeys and platforms.
  Windows and Linux users install the web app. The signed, notarized Mac app is
  for Apple silicon only. Request Mac builds separately. The owner publishes the draft.
- The site owns the domain. Keep the [server routes](server/wrangler.jsonc)
  narrow. A catch-all `/app*` would also take the site's Apple touch icon.
  Follow the [release workflow](../../.agents/skills/release/SKILL.md). Keep secrets
  separate per environment. Retire replaced Cloudflare resources with owner approval.
- Preview builds use the development server. Its data is disposable.
  Deploy it with `pnpm --filter @tastik/server run deploy:development`.
  Keep development analytics and error reports local. For a live PostHog check,
  use a production build and arrange cleanup of test events with the owner.
  PostHog filters automated browsers. Use a regular user agent and disable
  `navigator.webdriver` for that check.
- RevenueCat 12 required Swift Package Manager on iOS when we chose 11. Recheck
  that constraint before upgrading. Allow the Test Store in release mode only for
  builds that never reach the stores.
