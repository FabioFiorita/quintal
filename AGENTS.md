# Quintal

The monorepo where Fábio builds his apps. The source is public under the PolyForm Strict License, so never commit secrets, credentials or private notes.

## Layout

- `apps/<product>/<part>`: one folder per product. Parts are things like `contracts`, `server`, `mobile`, `web`, `desktop` and `site`. Packages are named `@<product>/<part>`.
- `packages/<name>`: code used by two or more products, named `@quintal/<name>`. A package moves here only when a second product needs it. Until then it lives in the product.
- `tooling/`: shared configuration and repository checks (`@quintal/tooling`).
- `.agents/skills/`: skills for coding agents. `.claude/skills` links to it.

## Building blocks

- **Feature.** One folder per capability under `src/features/`, with its behavior tests alongside.
- **Contract.** Zod schemas and inferred types for data crossing an app boundary, exported as TypeScript source. Contracts carry data and stable codes, and screens own the wording.
- **Client.** The product package that owns API calls, response validation, and shared queries used by screens.
- **Package boundaries.** Import another package through its public exports. Group files that change together by capability, keep the tests beside them, and keep public entry points small. Extract shared code when a second product uses it.
- **Integration.** The only module allowed to import an outside vendor's SDK, with a real and a local implementation and one shared suite, such as Hello's platform export.
- **Screen.** The UI for one route or destination.
- **Web and mobile.** Keep `src/app` or route files thin and put the screen in `src/features/<name>/screen.tsx`, components in `src/ui`, and vendor adapters in `src/integrations`.
- **Job.** A background or scheduled task with its own entry point.
- **Server.** `domain.ts` owns plain TypeScript business rules and storage interfaces and may import plain TypeScript `.pure.ts` helpers, `tables.ts` defines tables, `store.ts` implements storage, `routes.ts` validates and handles HTTP, `app.ts` composes the features, and `worker.ts` supplies runtime dependencies.

## Rules

1. **Scripts are the interface.** Every package exposes `typecheck` and `test` where they apply. The root lints and formats the whole repo with `lint`, `format` and `format:check`. Hooks, CI and agents call those, or `pnpm check` at the root. The `commit-msg` hook runs the commit message check with Node.
2. **Prefer standards:** OpenAPI, plain SQL migrations, OAuth, Conventional Commits.
3. **Shared packages export TypeScript source.** There is no build step between packages.
4. **Use the best tool, and pin it.** Versions are exact and live in the catalog in `pnpm-workspace.yaml`. A prerelease is fine when it is the better tool; keep it behind one module like any vendor. A patched dependency needs a written reason next to it.

## Working here

- The pre-push hook runs `pnpm check:changed`, and `pnpm check` remains the full run.
- If a check still fails after three attempts at fixing it, stop and ask Fábio.
- Test behavior users or callers rely on. For a bug fix, add a test that fails before the fix. There is no coverage target.
- Derive UI values during render, handle user actions in event handlers, and keep server state in the client queries. Let the React Compiler handle memoization. Scope a necessary effect to a named hook that owns the external resource.
- For a repeated mistake, first change the owning API so callers take the correct path. If callers can still make the mistake, add an Oxlint rule with a diagnostic that names the replacement. Run `pnpm format` for mechanical layout.
- Use the affected product's verification skill and exercise the changed behavior against its feature map. Use the local adapter for controlled states and the real adapter to verify the integration.
- Commits and PR titles follow Conventional Commits. The `commit-msg` hook checks commits.
- One concern per PR, kept small. Fábio reads every change.
- The planned app stack is Node 24, pnpm and TypeScript; Cloudflare Workers and D1; Expo; Vitest; oxlint and oxfmt. Adding a tool needs Fábio's approval.
