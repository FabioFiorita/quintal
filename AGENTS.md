# Quintal

The monorepo where the owner builds their apps. Products ship to the web, phones and the desktop, with a server and a marketing site, and every product is built the same way.

## What we never compromise on

1. **Public source.** The code is public under the PolyForm Strict License. Never commit secrets, credentials or private notes.
2. **One way to do each thing.** Agents copy what they find, so a second pattern spreads. When a new path replaces an old one, move stored data and every caller off the old contract, and delete the old path with the tests and docs that teach it in the same change. Refactor when it makes behavior easier to verify or solves a concrete problem; a measured performance gain can justify more complex internals when the behavior stays independently verifiable.
3. **A decision isn't done until a check enforces it.** Use the strongest guard: make the wrong thing impossible (the owning API, the types, the module structure, the dependency check), else an Oxlint rule or repository check whose message carries the decision, the reason and the fix, else a behavior test. Prove each guard fails on a planted violation and passes the corrected case. This file keeps only what no check can judge: delete any line a check now covers. The same applies to a mistake that recurs (it happened, or could happen, in a second place, or the owner corrected it twice). When older occurrences need a staged migration, guard new code and record what remains.

## Ways to hurt yourself

1. **Going live without the owner.** A deploy, a domain change, a release, a migration, a destructive action or a rule change needs the owner's approval unless they already gave it.
2. **Using another run's resources.** Concurrent runs get their own ports and data; leave what other runs own alone. Steps that need the same simulator or emulator run one at a time.
3. **Picking an open question yourself.** When a question that sets a pattern for other apps (a tool that does the same job as one the repo uses, styling, structure, a vendor) is unanswered, ask the owner again with a recommendation and list it under the PR's "Open questions". Keep working only on parts that don't depend on it.
4. **Running whole suites locally.** Run the tests you touched; CI runs every suite.

## Hit every surface

The common defect is a change that works where it was tested and is missing everywhere else. Before calling product work done, walk this list and say under the PR's "Surfaces" which entries applied:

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

- **Scripts are the interface.** Packages expose `typecheck` and `test`; the root runs `pnpm lint` and `pnpm format`. Keep a script when someone will run it again to make work reliable or a check reproducible.
- If a check still fails after three attempts at fixing it, stop and ask the owner.
- Fix root causes. Trace a failure to the first place the system went wrong and explain why the repair changes the outcome. If two failed fixes rest on the same assumption, test that assumption directly before a third.
- Handle a failure properly when people will clearly hit it in normal use. Name a rare failure in one line and leave it at "Try again" until someone reports it; weigh what extra handling costs to maintain.
- Test behavior users or callers rely on through observable results, with the real filesystem or database when that is what's covered. A bug fix gets a test you saw fail for the intended reason. No coverage target. Fix the cause of a flaky test instead of deleting it, unless another named check covers it; keep sole coverage of authentication, trust, persistence and races. Retries, sleeps and longer timeouts hide the original failure.
- Verify the outcome that was asked for. Reproduce a bug before editing and repeat the same action after the fix; if it won't reproduce, say what remains unverified. Drive a behavior change through its surface's verify skill with `--app <product>`, exercise each feature its `features` command lists, and say which platform you tested. Use the local adapter for controlled states and the real one to verify the integration. Record a video for a flow or an animation, screenshots for one screen, and the checks that ran for server work. Read back a prose edit.
- One concern and one owner per PR, kept small, in its own worktree. Open it with the problem in the user's terms and the evidence: the checks you ran, and before-and-after screenshots or a recording attached with `gh pr create --attach`, never committed. Add a small diagram when it helps review. Note rare-case findings in one line and keep the PR moving. Merge only after the checks pass on the current commit. Other agents read the PR's state rather than watching it.
- When several tasks feed one change, one agent integrates and verifies the result, checks each prerequisite before building on it, and keeps a sequence together when each step depends on seeing the last in the app.
- A review blocks only on a defect people hit in normal use; incorrect or misleading output or wording; lost or corrupted data; a security, permission or privacy mistake; a change that builds more than the task needs; or a second way of doing something the repo already does. Hypothetical rare failures get at most one line, marked "not blocking", and no request for more tests.
- When two review rounds in a row find problems the previous fix created, stop patching: rethink the design or bring it to the owner. File findings in code the change didn't touch as issues. A release waits only for problems that would make it worse than the previous one; fix the rest on `main` after it ships.
- Bring consequential product or architecture choices to the owner with a recommendation. When implementation convenience would make a product harder to use, explain the tradeoff and recommend the better experience.

## Taste

- Prefer standards: OpenAPI, plain SQL migrations, OAuth.
- Use the best tool, and follow the tooling a product already has. A well-known library, or one people commonly use for the job (Motion, Zustand, Zod), needs no approval: add it to the catalog in `pnpm-workspace.yaml` and name it with its reason in the PR. One that does the same job as a library the repo uses is an open question for the owner. A prerelease is fine when it is the better tool; keep it behind one module. A patched dependency needs a written reason next to it.
- Animate web UI with UI SDK behaviors first, and Motion only for what they don't cover.
- Put on a screen only what people need to act, and don't explain what is already visible. The [ui-review skill](.agents/skills/ui-review/SKILL.md) is the final pass before a UI pull request.
