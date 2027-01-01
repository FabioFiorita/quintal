# Quintal

The monorepo where I build my apps. _Quintal_ is Portuguese for backyard: the place where you build things on your own time.

Each app lives here next to what it shares with the others: sign-in, subscriptions, AI, email, the API foundation, onboarding, UI parts, integrations, the tooling, and the guidance my coding agents follow. A new idea starts from what the last app already proved.

## Apps

### [Tastik](https://tastik.fabiofiorita.com)

A calm companion for lists without deadlines: groceries, a trip, a shared bill. It runs on the web, iPhone, iPad and Mac, and shared lists update live for everyone on them. [Open the web app](https://tastik.fabiofiorita.com/app/).

![Four Tastik screens on an iPhone: every list, adding several items by typing one sentence, a kanban list, and the Home Screen widget](.github/readme/tastik.webp)

### [Capshug](https://capshug.fabiofiorita.com)

Reminds people to take their medicines, keeps track of what they took and says when to buy more. It runs on iPhone and iPad.

![Four Capshug screens on an iPhone: the doses due today, adding a medicine from a photo of its box, the stock left in each pack, and the record of doses taken](.github/readme/capshug.webp)

### Porcelain

A workspace for reviewing what coding agents write: each claim about a change is checked against the code, next to the evidence and the diff. It is being built now. The code stays on your own computer, and the reviews open on any device.

## Where to start reading

- **A bad connection.** [This test](apps/tastik/client/src/features/lists/unreliable-network.spec.ts) plays random stories against the real server code: requests that never arrive, answers that get lost, an app closed halfway and a friend changing the same list. In the end, the phone must show what the server saved. Capshug has [its own](apps/capshug/client/src/features/doses/unreliable-network.spec.ts) for doses and stock.
- **Business rules apart from everything else.** Files ending in `.pure.ts` have no database, network or clock, like the one that [plans every dose](apps/capshug/server/src/features/medicines/doses/plan.pure.ts). A [route](apps/capshug/server/src/features/medicines/routes/take-doses.ts) only connects them to the outside.
- **Boundaries a check enforces.** [One table](tooling/lint/import-boundary-table.ts) says what each part may import, and the linter fails on anything else.
- **Releases that undo themselves.** [The deploy script](tooling/release/deploy.ts) records a restore point, applies migrations that [may only add](tooling/migrations/additive.ts), checks the live server and goes back to the previous version when the check fails.
- **Native where it matters.** Widgets and Siri are written in Swift, for [Tastik](apps/tastik/mobile/targets/widget) and [Capshug](apps/capshug/mobile/targets/widget).

## How it is organized

Each product has one folder under `apps/`, with one package per part, named `@<product>/<part>`. Inside a part, code is grouped by feature.

| Part        | What it is                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `mobile`    | The iPhone and iPad app, built with Expo.                                                       |
| `web`       | Tastik's and Porcelain's web apps, built with React and TanStack Router.                        |
| `desktop`   | Tastik's and Porcelain's Mac apps: Electron with the web app inside.                            |
| `site`      | Tastik's and Capshug's marketing sites, built with Astro.                                       |
| `server`    | The API on a Cloudflare Worker, with Hono, Zod and D1.                                          |
| `daemon`    | Porcelain's program on your own computer: Node, Hono, SQLite and Git.                           |
| `client`    | API calls, response validation and the queries screens share, with an HTTP and a local adapter. |
| `contracts` | The Zod schemas for data crossing an app boundary.                                              |
| `i18n`      | The wording in English and Brazilian Portuguese.                                                |

Code moves to `packages/` once a second product needs it.

| Package                   | What it holds                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `@quintal/ai`             | AI requests on the server, with a monthly limit per account.                               |
| `@quintal/api`            | The API foundation: signed-in accounts, rate limits, routes and offline clients.           |
| `@quintal/apple`          | What the phone apps share with iOS: widgets, alarms and the signed-in session.             |
| `@quintal/auth`           | Accounts and sign-in, with the shared sign-in and account screens.                         |
| `@quintal/desktop`        | The Mac apps' window, menus, updates and sign-in in the browser.                           |
| `@quintal/email`          | Account email, such as password resets. Production sends it through Resend.                |
| `@quintal/i18n`           | Languages, prices, dates and the way shared wording joins a product's own.                 |
| `@quintal/import`         | Bringing people's data over from the old Swift apps.                                       |
| `@quintal/integrations`   | Analytics and error reporting, store review prompts and speech, each with a local version. |
| `@quintal/landing`        | The parts the marketing sites are built from.                                              |
| `@quintal/mobile-testing` | Stand-ins that let phone screen tests run in the browser.                                  |
| `@quintal/onboarding`     | The first-run flow on web and phone.                                                       |
| `@quintal/phone`          | How a phone app starts, with its developer tools and its reporting.                        |
| `@quintal/sandbox`        | The real server on this machine, with only the outside services pretend.                   |
| `@quintal/server`         | How a Worker starts: accounts, email, error reports and scheduled jobs.                    |
| `@quintal/subscriptions`  | The subscription check against RevenueCat, and the client's subscription query.            |
| `@quintal/ui`             | shadcn components, phone UI parts, theme tokens and hooks.                                 |
| `@quintal/web`            | How a web app starts: its session, first run, addresses and shared screens.                |

`tooling/` holds the shared configuration and repository checks (`@quintal/tooling`), and `tooling/studio` makes the videos and pictures for both apps' social posts with Remotion.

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
- [verify-server](.agents/skills/verify-server/SKILL.md): the API, as made-up people, with a clock that moves.
- [verify-desktop](.agents/skills/verify-desktop/SKILL.md): the desktop apps on Linux.
- [verify-site](.agents/skills/verify-site/SKILL.md): the marketing site on a local Worker.
- [ui-review](.agents/skills/ui-review/SKILL.md): the final pass on each changed screen before a UI pull request.
- [new-product](.agents/skills/new-product/SKILL.md): the questions to answer before a product is built here or brought in.

The web, phone, site and UI review passes cover English and Brazilian Portuguese, light and dark.

## License

Copyright © 2026 Fabio Fiorita.

The code is public so you can read it. It is not open source. Everything here is under the [PolyForm Strict License 1.0.0](LICENSE): you may read and run it for noncommercial purposes, and you may not distribute it or make changes or new works based on it.
