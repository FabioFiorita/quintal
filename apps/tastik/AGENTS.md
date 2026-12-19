# Tastik

Tastik is a calm place for lists without deadlines, alongside a task manager. Keep dates off lists, and treat
attachments, such as screenshots on a project item, as part of the list.

## Design

- Use the shadcn/ui preset `b1G4EpcTQ` on UI SDK with Lucide icons, and keep Tastik's crisper corners in the
  [web theme](web/src/theme.css), which the site shares. Follow the system appearance.
- Add components with `pnpm shadcn:add <component>`. Build missing pieces in the app's `src/ui` with the same
  tokens. Shared web controls go in `@quintal/ui/web`.
- Shared sign-in and account behavior changes and is tested in [auth](../../packages/auth/src). Tastik's screen
  tests cover its own wording, hooks, navigation and rows. Pass `onboardingLeftAt` to resume a first-run test
  partway through.

## Shipping

- The [first-release checklist](checklist.md) covers the journeys and platforms. Windows and Linux users install
  the web app. The Mac app is for Apple silicon only.
- The site owns the domain. Keep the [server routes](server/wrangler.jsonc) narrow: a catch-all `/app*` would also
  take the site's Apple touch icon. Keep secrets separate per environment. Retire replaced Cloudflare resources
  with the owner's approval.
- Preview builds use the development server, whose data is disposable. Deploy it with
  `pnpm --filter @tastik/server run deploy:development`.
- Development analytics and error reports stay local. For a live PostHog check, use a production build and arrange
  the cleanup of test events with the owner. PostHog filters automated browsers, so use a regular user agent and
  disable `navigator.webdriver`.
- RevenueCat 12 required Swift Package Manager on iOS when we chose 11. Recheck that before upgrading. Allow the
  Test Store in release mode only for builds that never reach the stores.
