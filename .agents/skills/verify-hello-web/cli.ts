import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { VerifyHelloServer } from "../verify-hello-server/server.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "apps/hello/web");
const vite = join(web, "node_modules/.bin/vite");
const browser = new BrowserDriver({
  initScript: fileURLToPath(new URL("./browser-setup.js", import.meta.url)),
});
const exec = promisify(execFile);

function worker(directory: string) {
  return new VerifyHelloServer(join(directory, "worker"));
}

class VerifyHelloWeb extends VerifyCli {
  private readonly client: "real" | "local";
  private readonly platform: "web" | "desktop";

  constructor(client: "real" | "local", platform: "web" | "desktop") {
    super(join(root, ".verify/hello-web"));
    this.client = client;
    this.platform = platform;
  }

  protected override get startUsage() {
    return "start [--client real|local] [--platform web|desktop]";
  }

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
    const api = this.client === "real" ? await worker(run.directory).start("default") : undefined;
    return {
      file: vite,
      args: ["--host", "127.0.0.1", "--port", String(run.port), "--strictPort"],
      cwd: web,
      env: {
        ...process.env,
        HELLO_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
        HELLO_WORKER_URL: api?.url,
        VITE_HELLO_CLIENT: this.client,
        VITE_HELLO_PLATFORM: this.platform,
        VITE_POSTHOG_KEY: "",
      },
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(run.url, { signal: AbortSignal.timeout(500) });
      if (!response.ok) return false;
      if (!existsSync(join(run.directory, "worker"))) return true;
      const api = await fetch(`${run.url}/api/health`, { signal: AbortSignal.timeout(500) });
      return api.ok && (await api.json()).status === "ok";
    } catch {
      return false;
    }
  }

  protected override async cleanup(directory: string) {
    try {
      await browser.close(directory);
    } finally {
      await worker(directory).stop("default");
    }
  }

  protected override targetCommands() {
    const readRun = (id: string) => this.readRun(id);
    const command = browser.command.bind(browser, readRun);

    return {
      ...browser.commands(readRun),
      inspect: command("inspect", 0, () => [
        "eval",
        `(() => {
          const submit = document.querySelector('form button[type="submit"]');
          const size = submit?.getBoundingClientRect();
          const name = document.querySelector('form input[name="name"]');
          const description = name?.getAttribute("aria-describedby");
          const item = document.querySelector("main li");
          const range = document.createRange();
          if (item) range.selectNodeContents(item);
          return {
            viewportWidth: innerWidth,
            pageWidth: document.documentElement.scrollWidth,
            submitButton: size && { width: size.width, height: size.height, disabled: submit.disabled },
            nameField: name && {
              invalid: name.getAttribute("aria-invalid") === "true",
              description: description ? document.getElementById(description)?.textContent : null,
            },
            firstGreetingLines: range.getClientRects().length,
          };
        })()`,
      ]),
      analytics: command("analytics", 0, () => [
        "eval",
        '(() => { if (!window.__helloAnalytics) throw new Error("Open the app with local analytics first."); return window.__helloAnalytics(); })()',
      ]),
      "release-export": command("release-export", 0, () => [
        "eval",
        'dispatchEvent(new Event("hello:release-export"))',
      ]),
      release: command("release", 0, () => [
        "eval",
        "(() => { const release = window.__releaseHelloRequest; if (!release) throw new Error('No held greetings request.'); delete window.__releaseHelloRequest; release(); return true; })()",
      ]),
    };
  }
}

const args = process.argv.slice(2);
function startOption(name: string, fallback: string) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  if (args[0] !== "start") return undefined;
  const [, value] = args.splice(index, 2);
  return value;
}

const client = startOption("--client", "real");
const platform = startOption("--platform", "web");
if ((client !== "real" && client !== "local") || (platform !== "web" && platform !== "desktop")) {
  console.error("Use start [--client real|local] [--platform web|desktop].");
  process.exitCode = 1;
} else {
  process.exitCode = await new VerifyHelloWeb(client, platform).run(args);
}
