import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { VerifyCommand, VerifyRun } from "./verify-cli.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const browser = join(root, "tooling/node_modules/.bin/agent-browser");
const exec = promisify(execFile);
const session = "agent";

type ReadRun = (id: string) => Promise<VerifyRun | undefined>;

function browserDirectory(directory: string) {
  return join(directory, "browser");
}

function namespace(directory: string) {
  return `quintal-${createHash("sha256").update(resolve(directory)).digest("hex").slice(0, 16)}`;
}

export class BrowserDriver {
  private readonly options: { initScript?: string; connectOverCdp?: boolean };

  constructor(options: { initScript?: string; connectOverCdp?: boolean } = {}) {
    this.options = options;
  }

  async check() {
    return exec(browser, ["--version"], { cwd: root });
  }

  async close(directory: string) {
    await this.drive(directory, ["close"]);
  }

  async drive(directory: string, args: string[], port?: number) {
    const state = browserDirectory(directory);
    await mkdir(state, { recursive: true });
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith("AGENT_BROWSER_")),
    );
    const result = await exec(browser, args, {
      cwd: root,
      env: {
        ...env,
        AGENT_BROWSER_SESSION: session,
        AGENT_BROWSER_NAMESPACE: namespace(directory),
        AGENT_BROWSER_PROFILE: port ? undefined : join(state, "profile"),
        AGENT_BROWSER_CDP: port ? String(port) : undefined,
        AGENT_BROWSER_INIT_SCRIPTS: this.options.initScript,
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

  command(
    readRun: ReadRun,
    usage: string,
    count: number,
    argsFor: (args: string[], run: VerifyRun) => string[] | Promise<string[]>,
  ): VerifyCommand {
    return {
      usage,
      run: async (args, id) => {
        if (args.length !== count) throw new Error(`Use ${usage}.`);
        const run = await readRun(id);
        if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
        return this.drive(
          run.directory,
          await argsFor(args, run),
          this.options.connectOverCdp ? run.port : undefined,
        );
      },
    };
  }

  commands(readRun: ReadRun) {
    function requireLocalPath(path: string, origin: string) {
      const url = new URL(path, origin);
      if (!path.startsWith("/") || url.origin !== origin)
        throw new Error("Open a local app path starting with /.");
      return url.href;
    }

    const command = this.command.bind(this, readRun);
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
      choose: command("choose <label>", 1, ([label]) => [
        "find",
        "text",
        label,
        "click",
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
      "fill-label": command("fill-label <label> <value>", 2, ([label, value]) => [
        "find",
        "label",
        label,
        "fill",
        value,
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
    };
  }
}
