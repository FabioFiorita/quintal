import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { copyFile, cp, mkdir, symlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver, type ReadRun } from "./browser.ts";
import { featuresCommand, VerifyCli, type VerifyCommand, type VerifyRun } from "./verify-cli.ts";

export interface SiteApp {
  /** The site's Astro folder, like apps/tastik/site. */
  readonly directory: string;
  /** The site's features.ts; see `featuresCommand`. */
  readonly features: URL;
  /** Variables the build needs, such as the switch to the local integrations. */
  readonly buildEnv: NodeJS.ProcessEnv;
  /** Commands only this site needs, such as reading its local integrations. */
  commands(browser: BrowserDriver, readRun: ReadRun): Record<string, VerifyCommand>;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const exec = promisify(execFile);
const browser = new BrowserDriver();

export class VerifySite extends VerifyCli {
  readonly #app: SiteApp;

  constructor(name: string, app: SiteApp) {
    super(join(root, ".verify", `${name}-site`));
    this.#app = app;
  }

  get #astro() {
    return join(this.#app.directory, "node_modules/.bin/astro");
  }

  get #wrangler() {
    return join(this.#app.directory, "node_modules/.bin/wrangler");
  }

  protected async checkDependencies() {
    const site = this.#app.directory;
    try {
      await exec(this.#astro, ["--version"], { cwd: site });
      await exec(this.#wrangler, ["--version"], { cwd: site });
      await browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the site.", { cause });
    }
  }

  protected async launch(run: VerifyRun) {
    const site = this.#app.directory;
    const manifest = JSON.parse(readFileSync(join(site, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const packages = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
    const modules = join(run.directory, "node_modules");
    const scopes = new Set(packages.map((name) => dirname(name)).filter((scope) => scope !== "."));
    await Promise.all([...scopes].map((scope) => mkdir(join(modules, scope), { recursive: true })));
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
    await exec(this.#astro, ["build"], {
      cwd: run.directory,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", ...this.#app.buildEnv },
    });
    return {
      file: this.#wrangler,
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
      features: featuresCommand(this.#app.features),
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
      ...browser.pageCommands(readRun),
      ...this.#app.commands(browser, readRun),
    };
  }
}
