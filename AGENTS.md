# Quintal

Quintal builds Tastik and Capshug. This file holds what the code, tests and lint can't tell you. Each product's identity and traps are in its own `apps/<product>/AGENTS.md`.

## Boundaries

- **The code is public**, under the PolyForm Strict License. Secrets, credentials and private notes stay out of it.
- **The owner approves** each production release once, store publication, domain changes and anything destructive.
- **Other agents are working here.** Use your own worktree, ports and data, leave their runs alone, and give each simulator or emulator to one run at a time.
- **Questions only the owner can answer** go in the PR's "Open questions" with a recommendation. That includes a new tool, vendor, style or structure shared by both products.

## Hit every surface

A change reaches every surface it affects: web, mobile, desktop, server and marketing site, in English and Brazilian Portuguese, in plain words people use. Report which apply in the PR's "Surfaces" section.

## Where code goes

- A package moves to `packages/` only when a second product needs it. It takes each product's wording and settings as options, with `/contracts` and `/server` entries, as in `packages/auth/`.
- A feature is one folder under `src/features/`, named in the product's language so the owner can trace a decision to the code, with its behavior tests alongside.
- Data crossing an app boundary is a Zod schema in the product's contracts, validated where it enters. When two layers disagree on a type, fix the contract. A small plain rule both sides run can live there too, like `doseTiming` in `apps/capshug/contracts/src/doses/schemas.ts`.
- The server returns stable codes and the UI writes the sentences: `aiLimitReachedCode` in `packages/ai/src/contracts/codes.pure.ts`, worded in `apps/capshug/mobile/src/features/ai-add/problems.ts`.
- A client operation has an `http` and a `local` adapter that pass one suite, instead of mocking requests, as in `apps/tastik/client/src/features/lists/adapters/`.
- A vendor SDK sits behind one integration with a real and a local version and one shared suite, as in `apps/tastik/site/src/integrations/releases/`.
- Route files stay thin, with the screen in its feature: `apps/tastik/web/src/routes/_signedIn/subscribe.tsx` and `apps/tastik/web/src/features/paywall/screen.tsx`.
- A server feature follows `apps/tastik/server/src/features/lists/`: rules in `domain.ts`, storage in `store.ts`, one route file per endpoint.

## Verification

Run the tests you touched, then `pnpm check:changed`. CI runs the rest.

- Drive a changed journey with the [web](.agents/skills/verify-web/SKILL.md), [mobile](.agents/skills/verify-mobile/SKILL.md), [desktop](.agents/skills/verify-desktop/SKILL.md) or [site](.agents/skills/verify-site/SKILL.md) skill and `--app <product>`. For shared code, check one consumer in each affected product.
- For mobile JS/UI, copy, layout and state changes, default to the Android emulator; use an iOS Simulator only for iOS-native behavior (widgets, Siri, AlarmKit, native glass, iOS pickers, entitlements) or a pre-release iOS check.
- A mobile change merges with proof from the app. When devices are busy, carry on with other work and hand off the check.
- Test phone screens in `screen.spec.tsx` with the app's `useTestScreen` and local client. Add missing native stand-ins to [mobile-testing](packages/mobile-testing/src/native/).
- Attach a recording for a flow or animation, a screenshot for a single screen, and the checks you ran for a server change — upload images and videos directly to the PR with `gh pr create --attach '<file>#<alt>'` or `gh pr edit --attach` (videos take no `#alt`).

## Taste

- Prefer standards: OpenAPI, plain SQL migrations, OAuth.
- A well-known library, or one people commonly use for the job (Motion, Zustand, Zod), needs no approval: add it to the catalog in `pnpm-workspace.yaml` and name it with its reason in the PR. One that does the same job as a library the repo uses is an open question. A prerelease is fine behind one module when it is the better tool. A patched dependency needs a written reason next to it.
- Animate web UI with UI SDK behaviors first, and Motion only for what they don't cover.
- Put on a screen only what people need to act, and don't explain what is already visible. The [ui-review skill](.agents/skills/ui-review/SKILL.md) is the final pass before a UI pull request.
