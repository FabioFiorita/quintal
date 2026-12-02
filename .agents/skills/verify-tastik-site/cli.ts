import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, cp, mkdir, symlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { features } from "../../../apps/tastik/site/features.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const site = join(root, "apps/tastik/site");
const astro = join(site, "node_modules/.bin/astro");
const wrangler = join(site, "node_modules/.bin/wrangler");
const exec = promisify(execFile);
const packages = [
  "astro",
  "@astrojs/react",
  "@tailwindcss/vite",
  "@tastik/i18n",
  "@ui-sdk/core",
  "@ui-sdk/react",
  "class-variance-authority",
  "cn",
  "posthog-js",
  "react",
  "react-dom",
  "tailwindcss",
  "vite",
  "zod",
];
const browser = new BrowserDriver();

class VerifyTastikSite extends VerifyCli {
  protected async checkDependencies() {
    try {
      await exec(astro, ["--version"], { cwd: site });
      await exec(wrangler, ["--version"], { cwd: site });
      await browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the site.", { cause });
    }
  }

  protected async launch(run: VerifyRun) {
    const modules = join(run.directory, "node_modules");
    await mkdir(join(modules, "@astrojs"), { recursive: true });
    await mkdir(join(modules, "@ui-sdk"), { recursive: true });
    await mkdir(join(modules, "@tailwindcss"), { recursive: true });
    await mkdir(join(modules, "@tastik"), { recursive: true });
    await Promise.all([
      copyFile(join(site, "wrangler.jsonc"), join(run.directory, "wrangler.jsonc")),
      copyFile(join(site, "astro.config.ts"), join(run.directory, "astro.config.ts")),
      copyFile(
        join(site, "vite-check-production.ts"),
        join(run.directory, "vite-check-production.ts"),
      ),
      copyFile(join(site, "tsconfig.json"), join(run.directory, "tsconfig.json")),
      cp(join(site, "src"), join(run.directory, "src"), { recursive: true }),
      ...packages.map((name) =>
        symlink(join(site, "node_modules", name), join(modules, name), "dir"),
      ),
    ]);
    if (existsSync(join(site, "public"))) {
      await cp(join(site, "public"), join(run.directory, "public"), { recursive: true });
    }
    await exec(astro, ["build"], {
      cwd: run.directory,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", PUBLIC_TASTIK_INTEGRATIONS: "local" },
    });
    return {
      file: wrangler,
      args: [
        "dev",
        "--local",
        "--ip",
        "127.0.0.1",
        "--port",
        String(run.port),
        "--inspector-port",
        "0",
        "--persist-to",
        join(run.directory, "worker"),
      ],
      cwd: run.directory,
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: "false",
        WRANGLER_LOG_PATH: join(run.directory, "wrangler.log"),
      },
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(run.url, { signal: AbortSignal.timeout(500) });
      return response.ok && response.headers.get("content-type")?.startsWith("text/html") === true;
    } catch {
      return false;
    }
  }

  protected override cleanup(directory: string) {
    return browser.close(directory);
  }

  protected override targetCommands() {
    const readRun = (id: string) => this.readRun(id);
    return {
      features: { usage: "features", run: async () => features() },
      ...browser.commands(readRun),
      inspect: browser.command(readRun, "inspect", 0, () => [
        "eval",
        `({
          path: location.pathname,
          language: document.documentElement.lang,
          alternates: Array.from(document.querySelectorAll('link[rel="alternate"][hreflang]'),
            (link) => ({ language: link.hreflang, path: link.getAttribute("href") })),
          scripts: document.scripts.length,
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
          islands: document.querySelectorAll("astro-island").length,
          hydrated: document.querySelectorAll("astro-island:not([ssr])").length,
        })`,
      ]),
      scheme: browser.command(readRun, "scheme <light|dark>", 1, ([scheme]) => {
        if (scheme !== "light" && scheme !== "dark")
          throw new Error("Use scheme light or scheme dark.");
        return ["set", "media", scheme];
      }),
      drag: {
        usage: "drag <card> <column>",
        run: async (args: string[], id: string) => {
          const [card, column] = args;
          if (args.length !== 2 || card === undefined || column === undefined)
            throw new Error("Use drag <card> <column>.");
          const run = await readRun(id);
          if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
          const drive = (command: string[]) => browser.drive(run.directory, command);
          const points = JSON.parse(
            await drive([
              "eval",
              `(() => {
                const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
                  .find((element) => element.textContent === ${JSON.stringify(card)});
                const column = document.querySelector('[data-slot="board-column"][data-column=${JSON.stringify(column)}]');
                if (!card || !column) return JSON.stringify(null);
                card.scrollIntoView({ block: "center" });
                const from = card.getBoundingClientRect();
                const to = column.getBoundingClientRect();
                return JSON.stringify({ x: from.x + from.width / 2, y: from.y + from.height / 2,
                  tx: to.x + to.width / 2, ty: to.y + to.height - 12 });
              })()`,
            ]),
          ) as string;
          const at = JSON.parse(points) as { x: number; y: number; tx: number; ty: number } | null;
          if (at === null) throw new Error(`No card ${card} or column ${column} on the page.`);
          await drive(["mouse", "move", String(at.x), String(at.y)]);
          await drive(["mouse", "down"]);
          await drive([
            "mouse",
            "move",
            String(at.tx),
            String(at.ty),
            "--steps",
            "24",
            "--duration",
            "900",
          ]);
          await drive(["mouse", "up"]);
          return `Dragged ${card} to ${column}.`;
        },
      },
      card: browser.command(readRun, "card <name>", 1, ([name]) => [
        "eval",
        `(() => {
          const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
            .find((element) => element.textContent === ${JSON.stringify(name)});
          card?.focus();
          return document.activeElement?.textContent ?? null;
        })()`,
      ]),
      record: browser.command(readRun, "record <path|stop>", 1, async ([path]) => {
        if (path === "stop") return ["record", "stop"];
        const output = resolve(path);
        await mkdir(dirname(output), { recursive: true });
        return ["record", "start", output];
      }),
      integrations: browser.command(readRun, "integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
      throw: browser.command(readRun, "throw <message>", 1, ([message]) => [
        "eval",
        `(setTimeout(() => { throw new Error(${JSON.stringify(message)}); }), "thrown")`,
      ]),
      board: browser.command(readRun, "board", 0, () => [
        "eval",
        `Object.fromEntries(Array.from(document.querySelectorAll('[data-slot="board-column"]'),
          (column) => [column.dataset.column, Array.from(column.querySelectorAll('[data-slot="board-card"]'),
            (card) => card.textContent)]))`,
      ]),
    };
  }
}

process.exitCode = await new VerifyTastikSite(join(root, ".verify/tastik-site")).run(
  process.argv.slice(2),
);
