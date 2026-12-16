# Quintal

Quintal builds Tastik and Capshug. Read product behavior in code and tests. Keep guidance for decisions they cannot explain.

## What we never compromise on

1. **Public source.** The code is public under the PolyForm Strict License. Never commit secrets, credentials or private notes.
2. **One way to do each thing.** When replacing a contract, migrate stored data and every caller. Remove the old path, tests and docs in the same change. Refactor for a concrete benefit. Justify complex optimizations with measurements and keep behavior independently verifiable.
3. **Enforce decisions and recurring fixes.** Guard a mistake when it can recur elsewhere or the owner has corrected it twice. Prefer an API, type, module boundary or dependency check that prevents mistakes. Otherwise use a lint or repository check explaining the problem and fix, then a behavior test. Verify that the guard rejects a planted violation and accepts its correction. Guard new code first in staged migrations and record what remains. Remove guidance once a check covers it.

## Ways to hurt yourself

1. **Approval.** Get production approval once per release. Ask before expanding scope, changing domains or rules, destructive actions or store publication.
2. **Concurrent runs.** Use separate ports and data. Leave other runs alone. Only one run uses a given simulator or emulator at a time.
3. **Open questions.** Bring unresolved cross-product choices (tools, style, structure, vendors) to the owner with a recommendation. List them in the PR’s “Open questions” and continue independent work.
4. **Running whole suites locally.** Run the tests you touched; CI runs the rest.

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

## Working here

**Own the outcome.** Continue until you verify the requested result, including delegated work. Before stopping at a milestone, ask what “keep going” would mean. Do that work if authorized. If blocked, continue independent work.

- **Scripts are the interface.** Packages expose `typecheck` and `test`; the root runs `pnpm lint` and `pnpm format`. Keep a script when someone will run it again to make work reliable or a check reproducible.
- If a check still fails after three attempts at fixing it, stop and ask the owner.
- Trace failures to their cause and explain why the fix works. If two fixes share a failed assumption, test it before a third.
- Handle common failures. For rare ones, offer "Try again" and note them in one line until reported. Weigh extra handling against maintenance cost.
- Test behavior users or callers rely on through observable results, with the real filesystem or database when that is what's covered. A bug fix gets a test you saw fail for the intended reason. No coverage target. Fix the cause of a flaky test instead of deleting it, unless another named check covers it; keep sole coverage of authentication, trust, persistence and races. Retries, sleeps and longer timeouts hide the original failure.
- One concern and one owner per PR, kept small, in its own worktree. Open it with the problem in the user's terms and the evidence: the checks you ran, and before-and-after screenshots or a recording attached with `gh pr create --attach`, never committed. Add a small diagram when it helps review. Note rare-case findings in one line and keep the PR moving. Merge only after the checks pass on the current commit. Other agents read the PR's state rather than watching it.
- When several tasks feed one change, one agent integrates and verifies the result, checks each prerequisite before building on it, and keeps a sequence together when each step depends on seeing the last in the app.
- A review blocks only on a defect people hit in normal use; incorrect or misleading output or wording; lost or corrupted data; a security, permission or privacy mistake; a change that builds more than the task needs; or a second way of doing something the repo already does. Hypothetical rare failures get at most one line, marked "not blocking", and no request for more tests.
- When two review rounds in a row find problems the previous fix created, stop patching: rethink the design or bring it to the owner. File findings in code the change didn't touch as issues. A release waits only for problems that would make it worse than the previous one; fix the rest on `main` after it ships.
- Bring consequential product or architecture choices to the owner with a recommendation. When implementation convenience would make a product harder to use, explain the tradeoff and recommend the better experience.

## Verification

- Exercise changed mobile journeys in the app before opening a PR. Recheck affected flows after edits. If devices are busy or unavailable, continue other work and hand off the check. Missing proof blocks merge.

- Reproduce a bug before editing and repeat the same action after the fix. Say what you couldn't verify. Read back prose edits.
- Use the [web](.agents/skills/verify-web/SKILL.md), [mobile](.agents/skills/verify-mobile/SKILL.md), [desktop](.agents/skills/verify-desktop/SKILL.md) or [site](.agents/skills/verify-site/SKILL.md) skill with `--app <product>`. From `features`, exercise the changed journey and nearby paths it could affect. For shared changes, check representative consumers across affected products and surfaces. Keep full release checks.
- Use local adapters to control states and real ones to verify integrations. Name the platforms tested. Record flows and animations, capture screenshots for a single screen and list the checks run for server changes.
- Test phone screens alongside the screen in `screen.spec.tsx` with the app's `useTestScreen` and local client. Add missing native stand-ins to [mobile-testing](packages/mobile-testing/src/native/).

## Taste

- Prefer standards: OpenAPI, plain SQL migrations, OAuth.
- Use the best tool, and follow the tooling a product already has. A well-known library, or one people commonly use for the job (Motion, Zustand, Zod), needs no approval: add it to the catalog in `pnpm-workspace.yaml` and name it with its reason in the PR. One that does the same job as a library the repo uses is an open question for the owner. A prerelease is fine when it is the better tool; keep it behind one module. A patched dependency needs a written reason next to it.
- Animate web UI with UI SDK behaviors first, and Motion only for what they don't cover.
- Put on a screen only what people need to act, and don't explain what is already visible. The [ui-review skill](.agents/skills/ui-review/SKILL.md) is the final pass before a UI pull request.
