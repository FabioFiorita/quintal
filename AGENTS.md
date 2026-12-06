# Quintal

The monorepo where the owner builds their apps. Products ship to the web, phones and the desktop, with a server and a marketing site, and every product is built the same way.

## What we never compromise on

1. **Public source.** The code is public under the PolyForm Strict License. Never commit secrets, credentials or private notes.
2. **One way to do each thing.** Agents copy what they find, so a second pattern spreads. When a new path replaces an old one, account for stored data and callers that still depend on the old contract, move every caller, and delete the old path with the tests and docs that teach it in the same change. Refactor when it makes behavior easier to verify or solves a concrete problem; a measured performance gain can justify more complex internals when the behavior stays independently verifiable.
3. **A decision isn't done until a check enforces it.** Use the strongest guard the repo can verify: first make the wrong thing impossible (change the owning API, the types, the module structure, or the dependency check that pnpm runs on every install), then an Oxlint rule or repository check whose message carries the decision, the reason and the fix, then a behavior test. Leave mechanical layout to `pnpm format`. Prove each guard fails on a planted violation and passes the corrected case. This file keeps only what no check can judge: delete any line a check now covers. The same applies to a mistake that recurs (it happened, or could happen, in a second place, or the owner corrected it twice). When older occurrences need a staged migration, guard new code and record what remains.

## Ways to hurt yourself

1. **Going live without the owner.** A deploy, a domain change, a release, a migration, a destructive action or a rule change needs the owner's approval unless they already gave it.
2. **Using another run's resources.** Concurrent runs get their own ports and data; leave what other runs own alone. Steps that need the same simulator or emulator run one at a time.
3. **Picking an open question yourself.** When a question that sets a pattern for other apps (a tool that does the same job as one the repo uses, styling, structure, a vendor) is unanswered, ask the owner again with a recommendation and list it under the PR's "Open questions", which blocks merging until it's answered. Keep working only on parts that don't depend on it.

## Hit every surface

The common defect is a change that works where it was tested and is missing everywhere else. Before calling product work done, walk this list and say which entries applied:

- **Surfaces.** Web, mobile, desktop, server and marketing site.
- **Languages.** English and Brazilian Portuguese, in plain words people use.
- **Contracts.** Data crossing an app boundary changes in the product's contracts, so every surface follows.
- **Integrations.** Analytics and error reporting each go through their own integration, with a real and a local version. Release builds refuse local adapters.

## Where code lives

- `apps/<product>/<part>`: one folder per product. `tooling/lint/app-parts.ts` lists the kinds of part. Packages are named `@<product>/<part>`.
- `packages/<name>`: code used by two or more products, named `@quintal/<name>`. A package moves here only when a second product needs it. Until then it lives in the product.
- `tooling/`: shared configuration and repository checks (`@quintal/tooling`).
- `.agents/skills/`: skills for coding agents. `.claude/skills` links to it.

### Building blocks

- **Feature.** One folder per capability under `src/features/`, with its behavior tests alongside. Give it a boundary where its behavior can be exercised on its own, and name it in the product's language so the owner can trace a product decision to the code.
- **Contract.** Zod schemas and inferred types for data crossing an app boundary. Contracts carry data and stable codes, and screens own the wording. They may also hold a small plain rule over contract data that the server and the client both run, like `doseTiming` in `apps/capshug/contracts/src/doses/schemas.ts`. Validate data where it enters an app and pass the resulting types inward. When two layers disagree on a type, fix the contract instead of re-parsing an internal value.
- **Client.** The product package that owns API calls, response validation, and shared queries used by screens. Each operation lives in `src/features/<feature>/<operation>.ts`, and `src/features/<feature>/adapters/` holds the `http` and `local` adapters and the suite both pass.
- **Package boundaries.** Import another package through its public exports. Group files that change together by capability, keep the tests beside them, and keep public entry points small.
- **Integration.** The only module allowed to import an outside vendor's SDK, with a real and a local implementation and one shared suite.
- **Screen.** The UI for one route or destination.
- **Web and mobile.** Keep `src/app` or route files thin and put the screen in `src/features/<name>/screen.tsx`, components in `src/ui`, and vendor adapters in `src/integrations`.
- **Job.** A background or scheduled task with its own entry point.
- **Server.** `domain.ts` owns plain TypeScript business rules and storage interfaces and may import plain TypeScript `.pure.ts` helpers, `tables.ts` defines tables, `store.ts` implements storage, one route file per endpoint at `src/features/<feature>/routes/<endpoint>.ts`, named for what it does, validates and handles its HTTP request, `app.ts` composes the features, and `worker.ts` supplies runtime dependencies.

### Patterns to follow

Hello, the first reference product, was removed. Its code stays at the `hello-reference` tag: read an example with `git show hello-reference:<path>`, or list a folder with `git ls-tree -r --name-only hello-reference <path>`. The examples show the pattern; where their file layout differs from the building blocks above, follow the building blocks. When a real product carries a pattern, replace its pointer with a path in that product.

- Zod contracts shared by the server and the client: `apps/tastik/contracts/src/lists/schemas.ts`.
- An in-memory local client passes the same suite as the HTTP client, instead of mocking requests with MSW: `apps/tastik/client/src/features/lists/adapters/local.spec.ts` and `http.spec.ts` beside it, with the suite in `testing.ts`.
- A server feature split into `domain.ts`, `tables.ts`, `store.ts` and one file per endpoint: `apps/tastik/server/src/features/lists/`.
- A package shared by products, with a `/contracts` entry for every app and a `/server` entry for `apps/*/server`, taking each product's wording and settings as options: `packages/auth/`.
- The server returns data and stable codes, and the UI writes the sentences: `invalidGreetingNameCode` in `apps/hello/contracts/src/greetings/schemas.ts`, worded in `apps/hello/web/src/features/greetings/screen.tsx`.
- English and Brazilian Portuguese with typed translation keys: `apps/tastik/i18n/src/index.ts`.
- Each integration has one module that imports the vendor SDK, a local version, and one suite both pass: `posthog.ts`, `local.ts` and `testing.ts` in `apps/tastik/site/src/integrations/analytics/`. Error reporting is a separate integration beside it, with its own PostHog module.
- Release builds refuse local adapters: `apps/tastik/site/vite-check-production.ts`, and for mobile `apps/tastik/mobile/scripts/check-release.ts` through `tooling/checks/phone-release.ts`.
- Thin routes with one screen per feature: `apps/hello/web/src/routes/index.tsx` and `apps/hello/web/src/features/greetings/screen.tsx`.
- Phone screen tests run in Vitest browser mode, with React Native and Expo modules swapped for DOM stand-ins in one folder: `apps/tastik/mobile/vitest.browser.config.ts`, `apps/tastik/mobile/src/testing/`, and the example `apps/tastik/mobile/src/features/sign-in/screen.spec.tsx`.

## Working here

- **Scripts are the interface.** Every package exposes `typecheck` and `test` where they apply. The root lints and formats the whole repo with `lint`, `format` and `format:check`. Hooks, CI and agents call those, or `pnpm check` at the root. Keep a script in the repo when it makes repeated work reliable or a check reproducible and someone will run it again.
- The pre-push hook runs the fast static checks (`pnpm lint`, `pnpm format:check` and `pnpm typecheck`) and leaves tests to CI, which runs `pnpm check:changed` on every pull request. Run `pnpm check:changed` yourself before pushing a change whose tests you haven't run, and `pnpm check` for the full run.
- If a check still fails after three attempts at fixing it, stop and ask the owner.
- Fix root causes. Trace a failure to the first place the system went wrong and explain why the repair changes the outcome. If two failed fixes rest on the same assumption, test that assumption directly before a third.
- Handle a failure properly when it's clear people will hit it in normal use. For a rare failure, name it in one line and leave it at "Try again" until someone reports it. Weigh what the extra handling would cost to maintain.
- Test behavior users or callers rely on, asserting observable results, with the real filesystem or database when its behavior is what the test covers. For a bug fix, add a test that fails before the fix, and see it fail for the intended reason. There is no coverage target. Before deleting a flaky test, find what caused the failure and fix a real race or a faulty test; if another check covers the same regression, name it. Keep sole coverage of authentication, trust, persistence and races. Retries, sleeps and longer timeouts can hide the original failure.
- Verify the outcome that was asked for. For a bug, reproduce it before editing and repeat the same action after the fix; if it won't reproduce, say what you observed and what remains unverified. For a behavior change, drive the affected part through the verify skill for its surface with `--app <product>`, as the product's `AGENTS.md` says, and exercise each feature its `features` command lists from the code, on a platform where the behavior can be observed, and say which platform you tested. Use the local adapter for controlled states and the real adapter to verify the integration. For a prose edit, read back the text and check the diff.
- Agents verify web changes with agent-browser. Record a video for a flow across screens or an animation, use screenshots for a change on one screen, and list the checks that ran for server work.
- One concern and one owner per PR, kept small, in its own worktree. Open the PR with the problem in the user's terms and the evidence: the checks you ran, and before-and-after screenshots or a recording for a visible change, attached with `gh pr create --attach`, never committed or pushed to a branch. Add a small diagram when it makes the change easier to review. Note rare-case findings in one line in the PR body and keep the PR moving. Merge only after the checks pass on the current commit. Other agents read the PR's state rather than watching it.
- When several tasks feed one change, one agent integrates them and verifies the combined result. Verify each prerequisite before building on it, and keep a sequence together when the next change depends on seeing the previous one in the app.
- A review blocks only on:
  - a defect people hit in normal use;
  - incorrect or misleading output or wording;
  - lost or corrupted data;
  - a security, permission or privacy mistake;
  - a change that builds more than the task needs;
  - a second way of doing something the repo already does.

  Hypothetical rare failures get at most one line, marked "not blocking", and the reviewer doesn't ask for more tests of rare paths.

- When two review rounds in a row find problems the previous fix created, stop patching: rethink the design or bring it to the owner. File findings in code the change didn't touch as issues. A release waits only for problems that would make it worse than the previous one; fix the rest on `main` after it ships.
- Bring consequential product or architecture choices to the owner with a recommendation. When implementation convenience would make a product harder to use, explain the tradeoff and recommend the better experience.

## Taste

- Prefer standards: OpenAPI, plain SQL migrations, OAuth, Conventional Commits (the `commit-msg` hook and the PR title check enforce the last).
- Use the best tool. Dependencies come from the catalog in `pnpm-workspace.yaml`, and `tooling/checks/dependencies.ts` refuses anything outside it and anything that replaces a settled choice. Follow the tooling a product already has. A well-known library, or one people commonly use for the job (Motion, Zustand, Zod), needs no approval: add it to the catalog and name it with its reason in the PR description. A library that does the same job as one the repo already uses, such as React Router next to TanStack Router, needs the owner: list it under "Open questions" with your recommendation. A prerelease is fine when it is the better tool; keep it behind one module like any vendor. A patched dependency needs a written reason next to it.
- Animate web UI with UI SDK behaviors first; use Motion only for what they don't cover (`dependencies.ts` refuses other animation libraries).
- Derive UI values during render, handle user actions in event handlers, and keep server state in the client queries. Let the React Compiler handle memoization, and scope a necessary effect to a named hook in `src/ui/hooks` that owns the external resource (`import-boundaries` enforces both).
- Express intent with names and structure, not comments in product code (`product-rules/no-source-comments`).
- Put on a screen only what people need to act, and don't explain what is already visible. The [ui-review skill](.agents/skills/ui-review/SKILL.md) is the final pass before a UI pull request; `ui-rules` lint enforces what it can.
