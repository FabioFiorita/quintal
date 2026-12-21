# Quintal

The monorepo where I build my apps. _Quintal_ is Portuguese for backyard: the place where you build things on your own time.

Each app lives here next to what it shares with the others: sign-in, subscriptions, AI, email, the API foundation, onboarding, UI parts, integrations, the tooling, and the guidance my coding agents follow. A new idea starts from what the last app already proved.

## Apps

Each product has one folder under `apps/`, with one package per part, named `@<product>/<part>`.

| Product                           | What it is                                                                      | Parts                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [Tastik](apps/tastik/AGENTS.md)   | A calm companion for lists without deadlines: groceries, a trip, a shared bill. | `web`, `mobile`, `desktop`, `server`, `site`, `client`, `contracts`, `i18n` |
| [Capshug](apps/capshug/AGENTS.md) | Reminds people to take their medicines and keeps track of what they took.       | `mobile`, `server`, `client`, `contracts`, `i18n`                           |

- `web`: the web app. `mobile`: the iPhone and iPad app, built with Expo. `desktop`: the Electron app with the web app inside. `site`: the marketing site.
- `server`: the API on a Cloudflare Worker, with Hono, Zod and D1.
- `client`: API calls, response validation and the queries screens share, with an HTTP and a local adapter.
- `contracts`: the Zod schemas for data crossing an app boundary.
- `i18n`: the wording in English and Brazilian Portuguese.

## Shared packages

Code moves to `packages/` once a second product needs it.

| Package                   | What it holds                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `@quintal/ai`             | AI requests on the server, with a monthly limit per account.                               |
| `@quintal/api`            | The API foundation: signed-in accounts, rate limits, routes and offline clients.           |
| `@quintal/auth`           | Accounts and sign-in, with the shared sign-in and account screens.                         |
| `@quintal/email`          | Account email, such as password resets, sent through Resend.                               |
| `@quintal/integrations`   | Analytics and error reporting, store review prompts and speech, each with a local version. |
| `@quintal/mobile-testing` | Stand-ins that let phone screen tests run in the browser.                                  |
| `@quintal/onboarding`     | The first-run flow on web and phone.                                                       |
| `@quintal/subscriptions`  | The subscription check against RevenueCat, and the client's subscription query.            |
| `@quintal/ui`             | shadcn components, phone UI parts, theme tokens and hooks.                                 |

`tooling/` holds the shared configuration and repository checks (`@quintal/tooling`).

## Working here

Use Node 24 (`.node-version`) and the pnpm version in `package.json`.

| Command                                                         | What it does                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile`                                | Installs dependencies and the Git hooks.                                                                           |
| `pnpm format`                                                   | Formats the repository.                                                                                            |
| `pnpm check`                                                    | Runs type checking, lint, the formatting check and every test.                                                     |
| `pnpm check:changed`                                            | Runs the checks for the packages a change touches and those that depend on them. CI runs it on every pull request. |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` | Run one part of `pnpm check`.                                                                                      |

Each package exposes `typecheck` and `test` where they apply; run one with `pnpm --filter <package> run <script>`.

[AGENTS.md](AGENTS.md) holds what the code and checks can't show: who approves what, and the proof a change needs. Each product's `AGENTS.md` adds what is particular to it.

## Verifying changes

Coding agents verify changes with the skills in `.agents/skills/`. The verify skills name the product with `--app`:

- [verify-web](.agents/skills/verify-web/SKILL.md): the web app on a local Vite server.
- [verify-mobile](.agents/skills/verify-mobile/SKILL.md): the phone app on an Android emulator.
- [verify-desktop](.agents/skills/verify-desktop/SKILL.md): the desktop app on Linux.
- [verify-site](.agents/skills/verify-site/SKILL.md): the marketing site on a local Worker.
- [ui-review](.agents/skills/ui-review/SKILL.md): the final pass on each changed screen before a UI pull request.

The web, phone, site and UI review passes cover English and Brazilian Portuguese, light and dark.

## License

Copyright © 2026 Fabio Fiorita.

The code is public so you can read it. It is not open source. Everything here is under the [PolyForm Strict License 1.0.0](LICENSE): you may read and run it for noncommercial purposes, and you may not distribute it or make changes or new works based on it.
