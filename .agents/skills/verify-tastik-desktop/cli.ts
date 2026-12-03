import { access, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDesktop, desktopDirectory } from "../../../apps/tastik/desktop/scripts/build.ts";
import {
  ensureElectron,
  openLink,
  sandboxMode,
  type SandboxMode,
} from "../../../apps/tastik/desktop/testing/launch.ts";
import { features } from "../../../apps/tastik/web/features.ts";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const electron = join(desktopDirectory, "node_modules/electron/dist/electron");
const packaged = join(desktopDirectory, "dist/packages/Tastik-0.1.0.AppImage");
const browser = new BrowserDriver({ connectOverCdp: true });
const offlinePostHog =
  "--host-resolver-rules=MAP us.i.posthog.com ~NOTFOUND, MAP *.posthog.com ~NOTFOUND";

function profileOf(directory: string) {
  return join(dirname(directory), "profiles", basename(directory));
}

class VerifyTastikDesktop extends VerifyCli {
  private readonly build: "development" | "packaged";

  constructor(build: "development" | "packaged") {
    super(join(root, ".verify/tastik-desktop"));
    this.build = build;
  }

  protected override get startUsage() {
    return "start [--packaged]";
  }

  protected async checkDependencies() {
    await ensureElectron();
    await browser.check();
    if (this.build === "packaged") {
      await access(packaged).catch(() => {
        throw new Error("Run pnpm --filter @tastik/desktop package before start --packaged.");
      });
    }
  }

  protected async launch(run: VerifyRun) {
    const debugging = [
      "--ozone-platform=headless",
      `--remote-debugging-port=${run.port}`,
      "--remote-debugging-address=127.0.0.1",
      `--user-data-dir=${profileOf(run.directory)}`,
      "--password-store=gnome-libsecret",
    ];
    if (this.build === "packaged") {
      await writeFile(join(run.directory, "desktop.json"), JSON.stringify({ build: "packaged" }));
      return {
        file: packaged,
        args: [...debugging, offlinePostHog],
        cwd: run.directory,
        env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: "1", TMPDIR: run.directory },
      };
    }
    const app = join(run.directory, "app");
    await buildDesktop(app, "local");
    const { mode } = await sandboxMode(app);
    await writeFile(
      join(run.directory, "desktop.json"),
      JSON.stringify({ build: "development", sandbox: mode }),
    );
    return {
      file: electron,
      args: [...debugging, ...(mode === "unsandboxed" ? ["--no-sandbox"] : []), app],
      cwd: run.directory,
    };
  }

  protected override async runDetails(directory: string) {
    return JSON.parse(await readFile(join(directory, "desktop.json"), "utf8")) as Record<
      string,
      unknown
    >;
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/json/list`, { signal: AbortSignal.timeout(500) });
      if (!response.ok) return false;
      const targets = (await response.json()) as { type: string; url: string }[];
      return targets.some(
        (target) => target.type === "page" && target.url.startsWith("tastik://app/"),
      );
    } catch {
      return false;
    }
  }

  protected override cleanup(directory: string) {
    return browser.close(directory);
  }

  protected override targetCommands() {
    const readRun = (id: string) => this.readRun(id);
    const command = browser.command.bind(browser, readRun);
    return {
      features: { usage: "features", run: async () => features() },
      "deep-link": {
        usage: "deep-link <url>",
        run: async ([link]: string[], id: string) => {
          const run = await readRun(id);
          if (!run || !link) throw new Error("Start a run, then pass a tastik:// link.");
          const details = (await this.runDetails(run.directory)) as {
            build: string;
            sandbox?: SandboxMode;
          };
          if (details.build !== "development") {
            throw new Error("deep-link delivers links to development runs only.");
          }
          await openLink(join(run.directory, "app"), details.sandbox ?? "sandboxed", {
            profile: profileOf(run.directory),
            link,
          });
          return `Delivered ${link} as a second launch.`;
        },
      },
      ...browser.commands(readRun),
      open: command("open <path>", 1, ([path]) => {
        if (!path?.startsWith("/")) throw new Error("Open an app path starting with /.");
        return ["eval", `(location.assign(${JSON.stringify(`tastik://app${path}`)}), "opened")`];
      }),
      inspect: command("inspect", 0, () => [
        "eval",
        `({
          url: location.href,
          language: document.documentElement.lang,
          title: document.title,
          heading: document.querySelector("h1")?.textContent ?? null,
          integrations: window.__tastik ? "local" : "posthog",
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        })`,
      ]),
      "attempt-outside-navigation": command("attempt-outside-navigation", 0, () => [
        "eval",
        '(location.assign("https://outside.invalid/"), window.open("https://outside.invalid/"), location.href)',
      ]),
      posthog: command("posthog", 0, () => [
        "eval",
        `performance.getEntriesByType("resource").filter((entry) => entry.name.includes("posthog")).map((entry) => ({ url: entry.name.split("?")[0], status: entry.responseStatus }))`,
      ]),
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
    };
  }
}

const args = process.argv.slice(2);
const isPackaged = args.includes("--packaged");
if (isPackaged && args[0] !== "start") {
  console.error("Use --packaged only with start.");
  process.exitCode = 1;
} else {
  process.exitCode = await new VerifyTastikDesktop(isPackaged ? "packaged" : "development").run(
    args.filter((arg) => arg !== "--packaged"),
  );
}
