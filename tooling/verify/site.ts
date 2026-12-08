import { execFile } from "node:child_process";
import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver, type ReadRun } from "./browser.ts";
import { heavyStep, runCapped } from "./machine.ts";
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

/** A site build takes under 2 GB; the cap stops one that runs away, as a copied site once did past 21 GB. */
export const siteBuild = { needMiB: 3072, capMiB: 3072 };

/**
 * Builds the site where it lives, as deploy does, into `outDir` on the same disk. In a copy of the
 * site under .verify/, Tailwind's class scanner walked the copy's node_modules and followed the
 * workspace links in circles, past 21 GB.
 */
export function buildSite(app: SiteApp, outDir: string, operation = "the site build") {
  return heavyStep(operation, { memoryMiB: siteBuild.needMiB }, () =>
    runCapped(
      operation,
      join(app.directory, "node_modules/.bin/astro"),
      ["build", "--outDir", outDir],
      {
        cwd: app.directory,
        env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", ...app.buildEnv },
        capMiB: siteBuild.capMiB,
      },
    ),
  );
}

export class VerifySite extends VerifyCli {
  readonly #name: string;
  readonly #app: SiteApp;

  constructor(name: string, app: SiteApp) {
    super(join(root, ".verify", `${name}-site`));
    this.#name = name;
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
    await copyFile(join(site, "wrangler.jsonc"), join(run.directory, "wrangler.jsonc"));
    await buildSite(this.#app, join(run.directory, "dist"), `the ${this.#name} site build`);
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
      "call-to-action": browser.command(
        readRun,
        "call-to-action <place> <label>",
        2,
        ([place, label]) => [
          "eval",
          `(() => {
            const link = Array.from(document.querySelectorAll('[data-call-to-action=${JSON.stringify(place)}]'))
              .find((element) => element.textContent.trim() === ${JSON.stringify(label)});
            if (!link) return null;
            addEventListener("click", (event) => event.preventDefault(), { once: true });
            link.click();
            return { place: link.dataset.callToAction, action: link.dataset.action, href: link.href };
          })()`,
        ],
      ),
      ...browser.pageCommands(readRun),
      ...this.#app.commands(browser, readRun),
    };
  }
}
