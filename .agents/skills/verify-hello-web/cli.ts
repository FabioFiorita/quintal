import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  VerifyCli,
  type VerifyCommand,
  type VerifyRun,
} from "../../../tooling/verify/verify-cli.ts";
import { VerifyHelloServer } from "../verify-hello-server/server.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "apps/hello/web");
const vite = join(web, "node_modules/.bin/vite");
const browser = join(root, "tooling/node_modules/.bin/agent-browser");
const initScript = fileURLToPath(new URL("./browser-setup.js", import.meta.url));
const exec = promisify(execFile);

function worker(directory: string) {
  return new VerifyHelloServer(join(directory, "worker"));
}

function browserDirectory(directory: string) {
  return join(directory, "browser");
}

async function drive(directory: string, args: string[]) {
  const state = browserDirectory(directory);
  await mkdir(state, { recursive: true });
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith("AGENT_BROWSER_")),
  );
  const result = await exec(browser, args, {
    cwd: root,
    env: {
      ...env,
      AGENT_BROWSER_SESSION: "hello",
      AGENT_BROWSER_SOCKET_DIR: state,
      AGENT_BROWSER_PROFILE: join(state, "profile"),
      AGENT_BROWSER_INIT_SCRIPTS: initScript,
      AGENT_BROWSER_NO_VERSION_CHECK: "1",
      AGENT_BROWSER_NO_WEBMCP: "1",
      AGENT_BROWSER_DOWNLOAD_PATH: state,
      AGENT_BROWSER_SCREENSHOT_DIR: state,
      XDG_DATA_HOME: join(state, "data"),
    },
    timeout: 30_000,
  }).catch((cause: unknown) => {
    const output = cause as { stderr?: string; message?: string };
    throw new Error(output.stderr?.trim() || output.message || "Browser command failed.", {
      cause,
    });
  });
  return result.stdout.trim();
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
      await exec(browser, ["--version"], { cwd: root });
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
      if (existsSync(join(browserDirectory(directory), "hello.pid"))) {
        await drive(directory, ["close"]);
      }
    } finally {
      await worker(directory).stop("default");
    }
  }

  protected override targetCommands() {
    function requireLocalPath(path: string, origin: string) {
      const url = new URL(path, origin);
      if (!path.startsWith("/") || url.origin !== origin)
        throw new Error("Open a local app path starting with /.");
      return url.href;
    }

    const command = (
      usage: string,
      count: number,
      argsFor: (args: string[], run: VerifyRun) => string[] | Promise<string[]>,
    ): VerifyCommand => ({
      usage,
      run: async (args, id) => {
        if (args.length !== count) throw new Error(`Use ${usage}.`);
        const run = await this.readRun(id);
        if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
        return drive(run.directory, await argsFor(args, run));
      },
    });

    return {
      open: command("open <path>", 1, ([path], run) => ["open", requireLocalPath(path, run.url)]),
      snapshot: command("snapshot", 0, () => ["snapshot"]),
      click: command("click <role> <name>", 2, ([role, name]) => [
        "find",
        "role",
        role,
        "click",
        "--name",
        name,
        "--exact",
      ]),
      fill: command("fill <role> <name> <value>", 3, ([role, name, value]) => [
        "find",
        "role",
        role,
        "fill",
        value,
        "--name",
        name,
        "--exact",
      ]),
      press: command("press <key>", 1, ([key]) => ["press", key]),
      viewport: command("viewport <width> <height>", 2, (size) => ["set", "viewport", ...size]),
      wait: command("wait <text>", 1, ([text]) => ["wait", "--text", text]),
      screenshot: command("screenshot <path>", 1, async ([path]) => {
        const output = resolve(path);
        await mkdir(dirname(output), { recursive: true });
        return ["screenshot", output];
      }),
      console: command("console", 0, () => ["console"]),
      errors: command("errors", 0, () => ["errors"]),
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
