# Tastik

Tastik is a calm place for lists without deadlines, alongside a task manager. Keep dates off lists, and treat
attachments, such as screenshots on a project item, as part of the list.

- The design is the shadcn/ui preset `b1G4EpcTQ` on UI SDK with Lucide icons and Tastik's crisper corners. The
  site shares the [web theme](web/src/theme.css). Add components with `pnpm shadcn:add <component>`.
- Windows and Linux users install the web app. The Mac app is for Apple silicon only.
- The site owns the domain. Keep the [server routes](server/wrangler.jsonc) narrow: a catch-all `/app*` would also
  take the site's Apple touch icon.
- Preview builds use the development server, whose data is disposable. Deploy it with
  `pnpm --filter @tastik/server run deploy:development`.
- Development analytics and error reports stay local. For a live PostHog check, use a production build and arrange
  the cleanup of test events with the owner. PostHog filters automated browsers, so use a regular user agent and
  disable `navigator.webdriver`.
- RevenueCat 12 required Swift Package Manager on iOS when we chose 11. Recheck that before upgrading. Allow the
  Test Store in release mode only for builds that never reach the stores.
