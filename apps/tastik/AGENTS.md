# Tastik

Tastik keeps the lists people keep: what to buy, what to pack, what a trip cost, what's left to do. Lists have no dates, and each one takes one of five kinds: simple, stepper, calculator, kanban or multi.

Verify marketing-site changes with the [verify-tastik-site skill](../../.agents/skills/verify-tastik-site/SKILL.md), web app changes with the [verify-tastik-web skill](../../.agents/skills/verify-tastik-web/SKILL.md), desktop changes with the [verify-tastik-desktop skill](../../.agents/skills/verify-tastik-desktop/SKILL.md), and mobile app changes on the Android emulator with the [verify-tastik-mobile skill](../../.agents/skills/verify-tastik-mobile/SKILL.md). Before a UI pull request, run the [ui-review skill](../../.agents/skills/ui-review/SKILL.md) on each changed screen as the final pass.

Phone screens get a `screen.spec.tsx` beside them that renders the screen with `useTestScreen` from `mobile/src/testing/screen.tsx` and the local client. `vitest.browser.config.ts` uses `phoneScreenTests` from `@quintal/mobile-testing/vitest`, which swaps React Native, Expo Router and Uniwind for the DOM stand-ins in `packages/mobile-testing/src/native/`, so a new stand-in or export goes there.

Sign-in and Account are the shared screens from `@quintal/auth/mobile`, built from the parts in `@quintal/ui/mobile`. Tastik's `src/features/sign-in/screen.tsx` and `src/features/account/screen.tsx` only pass in Tastik's hooks, wording (`useAccountScreenProduct`), analytics and the Manage subscription section. Change how those screens behave in `packages/auth/src/mobile`, where their tests run against an example product, and keep Tastik's own specs to what Tastik passes in. The shared screens use their own keys (`account.cancel`, `account.signOut`) rather than Tastik's `list.*` or `app.*` ones. `src/ui/theme.css` defines every variable in `themeTokens` from `@quintal/ui/theme` and has an `@source` line so Uniwind builds the class names used in `packages/*/src/mobile`; `phoneScreenTests` stops the phone screen tests of any `apps/*/mobile` whose theme misses either.

On the web, sign-in, sign-up, forgot password and reset password are the shared screens from `@quintal/auth/web`, built from `@quintal/ui/shadcn` and `TextField` from `@quintal/ui/web`. Tastik's `web/src/features/sign-in/pages.tsx` (`useAccountPages`) passes in Tastik's wording, `AppPage` and its router links, and each screen file passes its hooks and where to go after signing in. Change how those screens behave in `packages/auth/src/web`, where their tests run against an example product. `web/src/theme.css` has an `@source` line so Tailwind builds the classes used in `packages/*/src/web`, and `pnpm lint` refuses a web theme without it.

## What Tastik is

- **Purpose.** A calm companion for lists without deadlines: groceries, a trip, splitting a barbecue bill, a side project. It sits next to Reminders, Todoist or TickTick rather than competing with them. Lists have no date property, on purpose. Attachments matter, such as screenshots on a side-project item.
- **First release.**
  - The web app at `/app`, which browsers can install. Windows and Linux users get Tastik this way.
  - The iPhone and iPad app.
  - The Mac app (Electron).
  - The server under `/api`.
  - Android doesn't ship, but the Android emulator is the everyday check for the phone app during work.
- **UI style.** shadcn/ui on the ui-sdk base, from preset `b1G4EpcTQ` taken as it comes, with Lucide icons. Calm and unhurried, never productivity-styled.
  - The web app and the site import shadcn components from `@quintal/ui/shadcn/<component>`. `pnpm shadcn:add <component>` runs the shadcn CLI into `packages/ui/src/ui/shadcn/` and records each file it writes in `packages/ui/shadcn.lock.json`; `pnpm lint` refuses anything else in that folder and any shadcn folder in an app. Lint rules that disagree with shadcn's output and the React Compiler skip it. Components shadcn doesn't have (the board, the stepper) live in each app's `src/ui/` and use the preset's tokens; one that shared web screens also need, like `TextField`, lives in `@quintal/ui/web`.
  - The preset's tokens, font and base rules live in `web/src/theme.css`, the web app's stylesheet. The site's `src/styles/site.css` imports it as `@tastik/web/theme.css` and adds only what the site needs, and the phone app's tokens must match it.
  - The `dark` class follows the system's light or dark setting.
- **Done.** [checklist.md](checklist.md) lists every first-release feature with the scripted check that proves it. The release is done when every check passes on every surface its entry lists. Then the checklist is deleted.

## Hosting

Each environment is one Worker, built from `server/wrangler.jsonc`, that answers `/api` with the Hono app and serves the web app at `/app` from Workers Static Assets. The marketing site is its own Worker and owns `tastik.fabiofiorita.com`.

- **local:** `wrangler dev` and the test app, with a local D1 per run.
- **development:** the Worker `tastik-development` owns `dev.tastik.fabiofiorita.com`, with the D1 `tastik-development`. Its data can be wiped. Deploy with `pnpm --filter @tastik/server run deploy:development`, which builds the web app, applies the migrations and deploys. Preview phone builds and packaged desktop apps talk to it.
- **production:** the Worker `tastik-production` claims `tastik.fabiofiorita.com/api/*`, `/app`, `/app/*` and `/.well-known/oauth-*` with zone routes, which take precedence over the site's custom domain, and uses the D1 `tastik`. A single `/app*` pattern would also take site paths such as `/apple-touch-icon.png`. It stays offline until the owner approves the first release.

Builds for the development server send nothing to PostHog. They are built with `VITE_TASTIK_INTEGRATIONS=development` (web and desktop) or `EXPO_PUBLIC_TASTIK_INTEGRATIONS=development` (the `preview` profile in `eas.json`), keep analytics and error reports in memory and refuse a PostHog key; on web and desktop, `window.__tastik` reads what they recorded. Only production builds carry the key (`pnpm --filter @tastik/web build:production`, `pnpm --filter @tastik/desktop package:production`). To test the PostHog integration itself, build for production on purpose and delete the test events from the project afterwards. posthog-js drops events from automated browsers, so an agent-browser run sends nothing unless it sets a regular user agent and hides `navigator.webdriver`.

AI assistants connect to the MCP server at `/api/mcp` with OAuth. The server also answers `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`, so production claims `tastik.fabiofiorita.com/.well-known/oauth-*` with a zone route and `run_worker_first` lists it; the site serves the rest of `/.well-known`. The consent screen is the web app's `assistantConsentRoute` from `@tastik/contracts`, which the metadata names as the authorization endpoint.

The web app is built with the base `/app/` into `web/dist/app/`, and its `index.html` is copied to the root of `web/dist`: single-page-application fallback serves the root `index.html` for deep links like `/app/lists/<id>`. The Worker runs first for `/api/*` and for `/`, which it redirects to `/app/`.

Each environment has its own secrets, set from the owner's 1Password Environment with `secret pipe Personal TASTIK_… -- pnpm wrangler secret put … --env <environment>`. Creating a Cloudflare resource means deleting the earlier one it replaces.

After deploying production, check that the site's home page, `/pt-BR` and `/privacy` still load.

## Subscriptions

Tastik has a hard paywall: every change to a list, an item, a tag or an attachment answers `402 subscription_required` until the account has the RevenueCat entitlement `tastik_pro`. Reading stays open, so a lapsed subscriber keeps reading their lists and their attachments and can copy the lists, and so do a person's own view settings (sorting, Show completed). Each list route names its access in `listsContext` (`read`, `personal` or `change`), and each attachment route in `attachmentsContext`. An account with neither a subscription nor lists opens on the paywall; one with lists opens them read-only, and a change opens the paywall. `opensOnPaywall` in `@tastik/client` is the one place that decides it. The server is the only answer to "subscribed". It asks RevenueCat's REST API with the account id as the RevenueCat app user id, remembers an active answer until the period ends and an inactive one for a minute, and answers `503 subscription_check_failed` when RevenueCat can't be reached, so a subscriber never sees the paywall because of an outage.

The check, its cache, the RevenueCat REST adapter with its local version, the error codes and the client's subscription query live in `@quintal/subscriptions`, shared with Capshug. Tastik passes in what is its own: the entitlement id, the products, the prices and the wording.

Account asks the server where the subscription was bought (`GET /api/subscription/management`) and links to the App Store, or to RevenueCat's billing portal for a web subscription; that link works once, within five minutes. Deleting an account is never blocked: the server cancels a renewing web subscription, deletes the RevenueCat customer, and logs instead of failing when RevenueCat can't be reached. An App Store subscription keeps renewing, so the delete confirmation says so and offers Manage subscription.

- Screens read `useSubscription()` from `@tastik/client` and never the SDK's customer info. After a purchase, call `useRefreshSubscription()`, which asks the server again and reopens the lists.
- The paywall funnel in analytics: `screen_viewed` with `screen: "paywall"`, then `purchase_started` (`period`), then `purchase_completed` (`period`, `free_trial`). The desktop records `purchase_started` and the browser records the rest. "Check again" records `subscription_checked` (`active`).
- The RevenueCat SDKs only sell. Each app has one `src/integrations/purchases/revenuecat.ts`, whose functions take a `PurchasesUserId` and pass it as the app user id. Only `purchasesUserId(session)` from `@tastik/client` makes one, so a purchase on any surface lands on the account the server checks. The local client starts subscribed; `createLocalTastikClient({ subscribed: false })` shows the paywall, and its `subscribe()` stands in for a purchase.
- RevenueCat is in test mode, with the site's prices in USD ($0.99 a week, $19.99 a year). The Test Store holds USD only and no free trials. The project's only app is the Test Store, and its public SDK key is `test_XBakuIvlETSdgBuLJmKPMcWLUkQ`. Like the PostHog key, it is public by design and goes into the build config (`eas.json`, the web and desktop build scripts). A Test Store purchase shows a dialog with success, failure and cancel buttons and charges nothing, and a weekly period lasts about five minutes.
- The mobile app uses `react-native-purchases` 11, because 12 installs on iOS only through Swift Package Manager. A Test Store key in a release-mode build, such as an iPhone preview build, crashes on purpose unless `Purchases.configure` gets `dangerousSettings: { forceAllowTestStoreInReleaseBuilds: true }`. Set it only for builds that never reach the stores.
