# Tastik

Tastik keeps the lists people keep: what to buy, what to pack, what a trip cost, what's left to do. Lists have no dates, and each one takes one of five kinds: simple, stepper, calculator, kanban or multi.

Verify marketing-site changes with the [verify-tastik-site skill](../../.agents/skills/verify-tastik-site/SKILL.md), web app changes with the [verify-tastik-web skill](../../.agents/skills/verify-tastik-web/SKILL.md), desktop changes with the [verify-tastik-desktop skill](../../.agents/skills/verify-tastik-desktop/SKILL.md), and mobile app changes on the Android emulator with the [verify-tastik-mobile skill](../../.agents/skills/verify-tastik-mobile/SKILL.md).

## Hosting

Every part is served from `tastik.fabiofiorita.com` on Cloudflare Workers. The site Worker owns the custom domain. Other Workers claim paths with zone routes, which take precedence over the custom domain:

- The server (`tastik-server`) has the route `tastik.fabiofiorita.com/api/*`, and every endpoint lives under `/api`.
- The web app is an assets Worker with two routes, `tastik.fabiofiorita.com/app` and `tastik.fabiofiorita.com/app/*`. A single `/app*` pattern would also take site paths such as `/apple-touch-icon.png`. Build it with the base `/app/` into `dist/app/`, and copy `index.html` to the root of `dist`: single-page-application fallback serves the root `index.html` for deep links like `/app/lists/<id>`. `pnpm --filter @tastik/web deploy` builds and deploys it that way.

After deploying any part, check that the site's home page, `/pt-BR` and `/privacy` still load.
