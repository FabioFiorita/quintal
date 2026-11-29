# Quintal

The monorepo where I build my apps. _Quintal_ is Portuguese for backyard: the place where you build things on your own time.

Each app lives here next to what it shares with the others: the server foundation, the tooling, and the guidance my coding agents follow. A new idea starts from what the last app already proved.

## Status

[Hello](apps/hello/AGENTS.md) is the reference product. Its greeting feature runs on the web, Linux desktop and Android against a Cloudflare Worker and D1. It also has a static marketing site. The product guide links to the verification skills for each surface.

[Finances](apps/finances/AGENTS.md) has a local, read-only monthly review for bank and card accounts. The demo uses synthetic records to show posted and pending activity, issuer statements and gaps in the available data. Both products use the [web verification skill](.agents/skills/verify-web/SKILL.md).

Use Node 24 and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile` to install dependencies and `pnpm --filter @hello/web browser:install` to install the browser used by the tests. Run `pnpm format` to format changes and `pnpm check` for type checking, lint, formatting and tests.

## License

Copyright © 2026 Fabio Fiorita.

The code is public so you can read it. It is not open source. Everything here is under the [PolyForm Strict License 1.0.0](LICENSE): you may read and run it for noncommercial purposes, and you may not distribute it or make changes or new works based on it.
