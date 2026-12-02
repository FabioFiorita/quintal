# Quintal

The monorepo where the owner builds their apps. The source is public under the PolyForm Strict License, so never commit secrets, credentials or private notes.

## Layout

- `apps/<product>/<part>`: one folder per product. Parts are things like `contracts`, `server`, `mobile`, `web`, `desktop` and `site`. Packages are named `@<product>/<part>`.
- `packages/<name>`: code used by two or more products, named `@quintal/<name>`. A package moves here only when a second product needs it. Until then it lives in the product.
- `tooling/`: shared configuration and repository checks (`@quintal/tooling`).
- `.agents/skills/`: skills for coding agents. `.claude/skills` links to it.

## Building blocks

- **Feature.** One folder per capability under `src/features/`, with its behavior tests alongside. Give it a boundary where its behavior can be exercised on its own, and name it in the product's language so the owner can trace a product decision to the code.
- **Contract.** Zod schemas and inferred types for data crossing an app boundary, exported as TypeScript source. Contracts carry data and stable codes, and screens own the wording. Validate data where it enters an app and pass the resulting types inward. When two layers disagree on a type, fix the contract instead of re-parsing an internal value.
- **Client.** The product package that owns API calls, response validation, and shared queries used by screens. Each operation lives in `src/features/<feature>/<operation>.ts`, and `src/features/<feature>/adapters/` holds the `http` and `local` adapters and the suite both pass.
- **Package boundaries.** Import another package through its public exports. Group files that change together by capability, keep the tests beside them, and keep public entry points small. Extract shared code when a second product uses it.
- **Integration.** The only module allowed to import an outside vendor's SDK, with a real and a local implementation and one shared suite.
- **Screen.** The UI for one route or destination.
- **Web and mobile.** Keep `src/app` or route files thin and put the screen in `src/features/<name>/screen.tsx`, components in `src/ui`, and vendor adapters in `src/integrations`.
- **Job.** A background or scheduled task with its own entry point.
- **Server.** `domain.ts` owns plain TypeScript business rules and storage interfaces and may import plain TypeScript `.pure.ts` helpers, `tables.ts` defines tables, `store.ts` implements storage, one route file per endpoint validates and handles its HTTP request, `app.ts` composes the features, and `worker.ts` supplies runtime dependencies.

## Patterns to follow

Hello, the first reference product, was removed. Its code stays at the `hello-reference` tag: read an example with `git show hello-reference:<path>`, or list a folder with `git ls-tree -r --name-only hello-reference <path>`. The examples show the pattern; where their file layout differs from the decisions below, follow the decisions. When a real product carries a pattern, replace its pointer with a path in that product.

- Zod contracts shared by the server and the client: `apps/hello/contracts/src/greetings/schemas.ts`.
- An in-memory local client passes the same suite as the HTTP client, instead of mocking requests with MSW: `apps/hello/client/src/client.spec.ts`, with the suite in `apps/hello/client/src/features/greetings/testing.ts`.
- The server returns data and stable codes, and the UI writes the sentences: `invalidGreetingNameCode` in `apps/hello/contracts/src/greetings/schemas.ts`, worded in `apps/hello/web/src/features/greetings/screen.tsx`.
- English and Brazilian Portuguese with typed translation keys: `apps/hello/i18n/src/index.ts`.
- One integration module per vendor SDK, with a real and a local version and one shared suite: `apps/hello/web/src/integrations/analytics/posthog.ts`, `apps/hello/analytics/src/local.ts` and `apps/hello/analytics/src/testing.ts`.
- Release builds refuse local adapters: `apps/hello/web/vite-check-production.ts` and `apps/hello/mobile/scripts/check-release.ts`.
- Thin routes with one screen per feature: `apps/hello/web/src/routes/index.tsx` and `apps/hello/web/src/features/greetings/screen.tsx`.

Decisions:

- One file per operation. In the client, each operation lives in `src/features/<feature>/<operation>.ts`, and `src/features/<feature>/adapters/` holds `http`, `local` and the shared suite. On the server, each endpoint has its own route file.
- Agents verify web changes with agent-browser. Record a video for a flow across screens or an animation, use screenshots for a change on one screen, and list the checks that ran for server work.
- Web UI uses Tailwind v4 and is checked by `@shadcn/lint`.

## Rules

1. **Scripts are the interface.** Every package exposes `typecheck` and `test` where they apply. The root lints and formats the whole repo with `lint`, `format` and `format:check`. Hooks, CI and agents call those, or `pnpm check` at the root. The `commit-msg` hook runs the commit message check with Node. Keep a script in the repo when it makes repeated work reliable or a check reproducible and someone will run it again.
2. **Prefer standards:** OpenAPI, plain SQL migrations, OAuth, Conventional Commits.
3. **Shared packages export TypeScript source.** There is no build step between packages.
4. **Use the best tool, and pin it.** Versions are exact and live in the catalog in `pnpm-workspace.yaml`. A prerelease is fine when it is the better tool; keep it behind one module like any vendor. A patched dependency needs a written reason next to it.
5. **Replace, don't fork.** When a new path replaces an old one, account for stored data and callers that still depend on the old contract, move every caller, and delete the old path with the tests and docs that teach it in the same change. Agents copy what they find. Refactor when it makes behavior easier to verify or solves a concrete problem; a measured performance gain can justify more complex internals when the behavior stays independently verifiable.
6. **Guard recurring mistakes.** When a mistake recurs (it happened, or could happen, in a second place, or the owner corrected it twice), turn it into the strongest guard the repo can verify: first change the owning API so callers take the correct path, then types, then an Oxlint rule or check whose diagnostic names the replacement API or action, then a behavior test. Leave mechanical layout to `pnpm format`. Keep prose for judgment no check can enforce, and delete guidance the guard makes redundant. Show the guard catching the original mistake and passing the corrected case. When older occurrences need a staged migration, guard new code and record what remains.

## Working here

- The pre-push hook runs `pnpm check:changed`, and `pnpm check` remains the full run.
- If a check still fails after three attempts at fixing it, stop and ask the owner.
- Fix root causes. Trace a failure to the first place the system went wrong and explain why the repair changes the outcome. If two failed fixes rest on the same assumption, test that assumption directly before a third.
- Handle a failure properly when it's clear people will hit it in normal use. For a rare failure, name it in one line and leave it at "Try again" until someone reports it. Weigh what the extra handling would cost to maintain.
- Test behavior users or callers rely on, asserting observable results, with the real filesystem or database when its behavior is what the test covers. For a bug fix, add a test that fails before the fix, and see it fail for the intended reason. There is no coverage target. Before deleting a flaky test, find what caused the failure and fix a real race or a faulty test; if another check covers the same regression, name it. Keep sole coverage of authentication, trust, persistence and races. Retries, sleeps and longer timeouts can hide the original failure.
- Derive UI values during render, handle user actions in event handlers, and keep server state in the client queries. Let the React Compiler handle memoization. Scope a necessary effect to a named hook that owns the external resource.
- Verify the outcome that was asked for. For a bug, reproduce it before editing and repeat the same action after the fix; if it won't reproduce, say what you observed and what remains unverified. For a behavior change, drive the affected part through the verification skill its product's `AGENTS.md` names and exercise it against the skill's feature map, on a platform where the behavior can be observed, and say which platform you tested. Use the local adapter for controlled states and the real adapter to verify the integration. Update the skill's feature map when the behavior it describes changes. For a prose edit, read back the text and check the diff.
- Commits and PR titles follow Conventional Commits. The `commit-msg` hook checks commits.
- One concern and one owner per PR, kept small, in its own worktree. Open the PR with the problem in the user's terms and the evidence: the checks you ran, and before-and-after screenshots or a recording for a visible change, attached with `gh pr create --attach`, never committed or pushed to a branch. Add a small diagram when it makes the change easier to review. Note rare-case findings in one line in the PR body and keep the PR moving. Merge only after the checks pass on the current commit. Other agents read the PR's state rather than watching it.
- Concurrent runs get their own ports and data; leave what other runs own alone. When several tasks feed one change, one agent integrates them and verifies the combined result. Verify each prerequisite before building on it, and keep a sequence together when the next change depends on seeing the previous one in the app. Steps that need the same simulator or emulator run one at a time.
- A review blocks only on:
  - a defect people hit in normal use;
  - incorrect or misleading output or wording;
  - lost or corrupted data;
  - a security, permission or privacy mistake;
  - a change that builds more than the task needs;
  - a second way of doing something the repo already does.

  Hypothetical rare failures get at most one line, marked "not blocking", and the reviewer doesn't ask for more tests of rare paths.

- When two review rounds in a row find problems the previous fix created, stop patching: rethink the design or bring it to the owner. File findings in code the change didn't touch as issues. A release waits only for problems that would make it worse than the previous one; fix the rest on `main` after it ships.
- Bring consequential product or architecture choices to the owner with a recommendation. When implementation convenience would make a product harder to use, explain the tradeoff and recommend the better experience. A release, migration, destructive action or rule change needs the owner's approval unless they already gave it.
- The planned app stack is Node 24, pnpm and TypeScript; Cloudflare Workers and D1; Expo; Vitest; oxlint and oxfmt. Adding a tool needs the owner's approval: follow the tooling a product already has, ask whether another project should be the reference, then recommend what fits.
