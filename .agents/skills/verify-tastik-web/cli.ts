import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { features } from "../../../apps/tastik/web/features.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "apps/tastik/web");
const vite = join(web, "node_modules/.bin/vite");
const exec = promisify(execFile);
const browser = new BrowserDriver({
  initScript: fileURLToPath(new URL("./browser-setup.js", import.meta.url)),
});

class VerifyTastikWeb extends VerifyCli {
  protected async checkDependencies() {
    try {
      await exec(vite, ["--version"], { cwd: web });
      await browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the web app.", {
        cause,
      });
    }
  }

  protected async launch(run: VerifyRun) {
    return {
      file: vite,
      args: ["--host", "127.0.0.1", "--port", String(run.port), "--strictPort"],
      cwd: web,
      env: {
        ...process.env,
        TASTIK_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
        VITE_POSTHOG_KEY: "",
      },
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/app/`, { signal: AbortSignal.timeout(500) });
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
    const command = browser.command.bind(browser, readRun);
    return {
      features: { usage: "features", run: async () => features() },
      ...browser.commands(readRun),
      inspect: command("inspect", 0, () => [
        "eval",
        `({
          path: location.pathname,
          language: document.documentElement.lang,
          title: document.title,
          heading: document.querySelector("h1")?.textContent ?? null,
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        })`,
      ]),
      scheme: command("scheme <light|dark>", 1, ([scheme]) => {
        if (scheme !== "light" && scheme !== "dark")
          throw new Error("Use scheme light or scheme dark.");
        return ["set", "media", scheme];
      }),
      record: command("record <path|stop>", 1, async ([path]) => {
        if (path === "stop") return ["record", "stop"];
        const output = resolve(path);
        await mkdir(dirname(output), { recursive: true });
        return ["record", "start", output];
      }),
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
      throw: command("throw <message>", 1, ([message]) => [
        "eval",
        `(setTimeout(() => { throw new Error(${JSON.stringify(message)}); }), "thrown")`,
      ]),
    };
  }
}

process.exitCode = await new VerifyTastikWeb(join(root, ".verify/tastik-web")).run(
  process.argv.slice(2),
);
