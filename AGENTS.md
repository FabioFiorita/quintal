# Quintal

Quintal builds Tastik and Capshug. The code and tests explain what the products do. This file holds what is particular to this repository, and the owner's sessions also load his general ones from a private plugin.

## Before you start

- **The code is public** under the PolyForm Strict License, so secrets, credentials and private notes stay out of it.
- **The owner approves** each production release once, store publication, domain changes and anything destructive.
- **Other agents are working here.** Use your own worktree, ports and data, leave their runs alone, and give each simulator or emulator to one run at a time.
- **Run the tests you touched.** CI runs the rest.
- **Questions only the owner can answer** go in the PR's "Open questions" with a recommendation. That includes a new tool, vendor, style or structure shared by both products.

## Hit every surface

Check every affected surface. Report which apply in the PR’s “Surfaces” section.

- **Surfaces.** Web, mobile, desktop, server and marketing site.
- **Languages.** English and Brazilian Portuguese, in plain words people use.
- **Contracts.** Boundary data changes in the product's contracts, so every surface follows.
- **Integrations.** Analytics and error reporting each go through their own integration, with a real and a local version.

## Where code lives

- `apps/<product>/<part>`: one folder per product, in packages named `@<product>/<part>`.
- `packages/<name>`: code used by two or more products, named `@quintal/<name>`. A package moves here only when a second product needs it.
- `tooling/`: shared configuration and repository checks. `.agents/skills/`: skills for coding agents.

### Building blocks

- **Feature.** One folder per capability under `src/features/`, with its behavior tests alongside, exercisable on its own, and named in the product's language so the owner can trace a decision to the code.
- **Contract.** Zod schemas and inferred types for data crossing an app boundary: data and stable codes, while screens own the wording, plus at most a small plain rule both sides run, like `doseTiming` in `apps/capshug/contracts/src/doses/schemas.ts`. Validate data where it enters an app and pass the typed result inward; when two layers disagree on a type, fix the contract.
- **Client.** The product package that owns API calls, response validation and the queries screens share, one file per operation, with `http` and `local` adapters that pass one suite instead of mocking requests with MSW, as in `apps/tastik/client/src/features/lists/adapters/`.
- **Package boundaries.** Import another package through its public exports, group files that change together, and keep public entry points small.
- **Integration.** The only module allowed to import an outside vendor's SDK, with a real and a local implementation and one shared suite, as in `apps/tastik/site/src/integrations/analytics/`.
- **Screen.** The UI for one route or destination. Keep `src/app` or route files thin, with the screen in `src/features/<name>/screen.tsx`, components in `src/ui` and vendor adapters in `src/integrations`.
- **Job.** A background or scheduled task with its own entry point.
- **Server.** Business rules and storage interfaces in `domain.ts`, storage in `tables.ts` and `store.ts`, one route file per endpoint, composed in `app.ts`, with runtime dependencies from `worker.ts`, as in `apps/tastik/server/src/features/lists/`.

### Patterns to follow

- A shared package with `/contracts` and `/server` entries, taking each product's wording and settings as options: `packages/auth/`.
- The server returns stable codes and the UI writes the sentences: `aiLimitReachedCode` in `packages/ai/src/contracts/codes.pure.ts`, worded in `apps/capshug/mobile/src/features/ai-add/problems.ts`.
- English and Brazilian Portuguese with typed translation keys: `apps/tastik/i18n/src/index.ts`.
- A thin route and its screen: `apps/tastik/web/src/routes/_signedIn/subscribe.tsx` and `apps/tastik/web/src/features/paywall/screen.tsx`.

## Scripts and verification

Packages expose `typecheck` and `test`. The root runs `pnpm lint`, `pnpm format` and `pnpm check:changed`. Keep a script when someone will run it again.

- Drive a changed journey with the [web](.agents/skills/verify-web/SKILL.md), [mobile](.agents/skills/verify-mobile/SKILL.md), [desktop](.agents/skills/verify-desktop/SKILL.md) or [site](.agents/skills/verify-site/SKILL.md) skill and `--app <product>`. Its `features` folder lists the nearby paths to check. For shared code, check one consumer in each affected product.
- A mobile change merges with proof from the app. When devices are busy, carry on with other work and hand off the check.
- Use local adapters to control states and real ones to verify integrations.
- Test phone screens alongside the screen in `screen.spec.tsx` with the app's `useTestScreen` and local client. Add missing native stand-ins to [mobile-testing](packages/mobile-testing/src/native/).
- Attach a recording for a flow or animation, a screenshot for a single screen, and the checks you ran for a server change.

## Taste

- Prefer standards: OpenAPI, plain SQL migrations, OAuth.
- Use the best tool, and follow the tooling a product already has. A well-known library, or one people commonly use for the job (Motion, Zustand, Zod), needs no approval: add it to the catalog in `pnpm-workspace.yaml` and name it with its reason in the PR. One that does the same job as a library the repo uses is an open question for the owner. A prerelease is fine when it is the better tool; keep it behind one module. A patched dependency needs a written reason next to it.
- Animate web UI with UI SDK behaviors first, and Motion only for what they don't cover.
- Put on a screen only what people need to act, and don't explain what is already visible. The [ui-review skill](.agents/skills/ui-review/SKILL.md) is the final pass before a UI pull request.
