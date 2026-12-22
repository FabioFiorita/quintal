import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { VerifyCommand, VerifyRun } from "./verify-cli.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const browser = join(root, "tooling/node_modules/.bin/agent-browser");
const exec = promisify(execFile);
const session = "agent";

export type ReadRun = (id: string) => Promise<VerifyRun | undefined>;

function browserDirectory(directory: string) {
  return join(directory, "browser");
}

function namespace(directory: string) {
  return `quintal-${createHash("sha256").update(resolve(directory)).digest("hex").slice(0, 16)}`;
}

const largestPageFile = 48 * 1024;

async function pageFile(path: string, type: string) {
  const bytes = await readFile(resolve(path));
  if (bytes.length > largestPageFile)
    throw new Error(
      `Paste or drop files up to ${largestPageFile / 1024} KiB; use upload for larger ones.`,
    );
  return { name: basename(path), type, base64: bytes.toString("base64") };
}

function transferScript(
  file: { name: string; type: string; base64: string },
  kind: "paste" | "drop",
) {
  return `(() => {
    const file = ${JSON.stringify(file)};
    const bytes = Uint8Array.from(atob(file.base64), (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], file.name, { type: file.type }));
    if (${JSON.stringify(kind)} === "paste") {
      const target = document.activeElement ?? document.body;
      target.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
      return { pasted: file.name, into: target.getAttribute("aria-label") ?? target.tagName };
    }
    const dialogs = document.querySelectorAll("[role=dialog]");
    const area = (dialogs[dialogs.length - 1] ?? document.body).getBoundingClientRect();
    const target = document.elementFromPoint(area.left + area.width / 2, area.top + area.height / 2) ?? document.body;
    for (const type of ["dragenter", "dragover", "drop"]) {
      target.dispatchEvent(new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }));
    }
    return { dropped: file.name, onto: target.getAttribute("aria-label") ?? target.tagName };
  })()`;
}

interface Words {
  0: [];
  1: [string];
  2: [string, string];
  3: [string, string, string];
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

  commandFor(readRun: ReadRun) {
    return <Count extends keyof Words>(
      usage: string,
      count: Count,
      argsFor: (args: Words[Count], run: VerifyRun) => string[] | Promise<string[]>,
    ): VerifyCommand => ({
      usage,
      run: async (args, id) => {
        if (args.length !== count) throw new Error(`Use ${usage}.`);
        const run = await readRun(id);
        if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
        return this.drive(
          run.directory,
          await argsFor(args as Words[Count], run),
          this.options.connectOverCdp ? run.port : undefined,
        );
      },
    });
  }

  commands(readRun: ReadRun) {
    function requireLocalPath(path: string, origin: string) {
      const url = new URL(path, origin);
      if (!path.startsWith("/") || url.origin !== origin)
        throw new Error("Open a local app path starting with /.");
      return url.href;
    }

    const command = this.commandFor(readRun);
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
      upload: command("upload <label> <path>", 2, ([label, path]) => [
        "upload",
        `input[type=file][aria-label=${JSON.stringify(label)}]`,
        resolve(path),
      ]),
      "paste-file": command("paste-file <path> <type>", 2, async ([path, type]) => [
        "eval",
        transferScript(await pageFile(path, type), "paste"),
      ]),
      "drop-file": command("drop-file <path> <type>", 2, async ([path, type]) => [
        "eval",
        transferScript(await pageFile(path, type), "drop"),
      ]),
      download: command("download <label> <path>", 2, async ([label, path]) => {
        const output = resolve(path);
        await mkdir(dirname(output), { recursive: true });
        return ["download", `[aria-label=${JSON.stringify(label)}]`, output];
      }),
      console: command("console", 0, () => ["console"]),
      errors: command("errors", 0, () => ["errors"]),
    };
  }

  pageCommands(readRun: ReadRun) {
    const command = this.commandFor(readRun);
    return {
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
      throw: command("throw <message>", 1, ([message]) => [
        "eval",
        `(setTimeout(() => { throw new Error(${JSON.stringify(message)}); }), "thrown")`,
      ]),
    };
  }

  async drag(readRun: ReadRun, id: string, pointsScript: string) {
    const run = await readRun(id);
    if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
    const drive = (args: string[]) => this.drive(run.directory, args);
    const points = JSON.parse(await drive(["eval", pointsScript])) as string;
    const at = JSON.parse(points) as { x: number; y: number; tx: number; ty: number } | null;
    if (at === null) return false;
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
    return true;
  }
}
