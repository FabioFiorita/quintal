import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDesktop } from "../../../apps/hello/desktop/scripts/build.ts";
import {
  electronLaunch,
  ensureElectron,
  probeSandbox,
  type SandboxMode,
} from "../../../apps/hello/desktop/testing/launch.ts";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { VerifyHelloServer } from "../verify-hello-server/server.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const browser = new BrowserDriver({ connectOverCdp: true });

function worker(directory: string) {
  return new VerifyHelloServer(join(directory, "worker"));
}

class VerifyHelloDesktop extends VerifyCli {
  private readonly sandbox: SandboxMode;
  private readonly dialogFixture: boolean;

  constructor(sandbox: SandboxMode, dialogFixture: boolean) {
    super(join(root, ".verify/hello-desktop"));
    this.sandbox = sandbox;
    this.dialogFixture = dialogFixture;
  }

  protected override get startUsage() {
    return "start [--no-sandbox] [--dialog-fixture]";
  }

  protected async checkDependencies() {
    await ensureElectron();
    await browser.check();
  }

  protected override async doctor() {
    await this.checkDependencies();
    const probe = await probeSandbox();
    return {
      status: "ready",
      sandboxed: probe.supported,
      ...(probe.supported ? {} : { reason: probe.reason, developmentOption: "start --no-sandbox" }),
    };
  }

  protected async launch(run: VerifyRun) {
    if (this.sandbox === "sandboxed") {
      const probe = await probeSandbox();
      if (!probe.supported) {
        throw new Error(
          `This host cannot run Electron sandboxed.\n${probe.reason}\nUse start --no-sandbox only for development on this host.`,
        );
      }
    }

    const details = { sandbox: this.sandbox, dialog: this.dialogFixture ? "fixture" : "native" };
    await writeFile(join(run.directory, "desktop.json"), JSON.stringify(details));
    await writeFile(
      join(run.directory, "output.log"),
      `Electron mode: ${details.sandbox}. Save dialog: ${details.dialog}.\n`,
    );

    const packageDirectory = join(run.directory, "app");
    await buildDesktop(packageDirectory, { development: true, dialogFixture: this.dialogFixture });
    const api = await worker(run.directory).start("default");
    return electronLaunch(
      run.directory,
      packageDirectory,
      this.sandbox,
      [`--remote-debugging-port=${run.port}`, "--remote-debugging-address=127.0.0.1"],
      {
        HELLO_DESKTOP_WORKER_URL: api.url,
        HELLO_DESKTOP_SAVE_PATH: this.dialogFixture ? "greetings.json" : undefined,
        HELLO_DESKTOP_BRIDGE_INPUT: undefined,
      },
    );
  }

  protected override async runDetails(directory: string) {
    return JSON.parse(await readFile(join(directory, "desktop.json"), "utf8")) as {
      sandbox: SandboxMode;
      dialog: "fixture" | "native";
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/json/list`, { signal: AbortSignal.timeout(500) });
      if (!response.ok) return false;
      const targets = (await response.json()) as { type: string; url: string }[];
      return targets.some((target) => target.type === "page" && target.url === "hello://app/");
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
    return {
      ...browser.commands(readRun),
      open: browser.command(readRun, "open /", 1, ([path]) => {
        if (path !== "/") throw new Error("The desktop window has one page. Use open /.");
        return ["reload"];
      }),
      "attempt-outside-navigation": browser.command(
        readRun,
        "attempt-outside-navigation",
        0,
        () => ["eval", 'location.assign("https://outside.invalid/")'],
      ),
    };
  }
}

const args = process.argv.slice(2);
const noSandbox = args.includes("--no-sandbox");
const dialogFixture = args.includes("--dialog-fixture");
if ((noSandbox || dialogFixture) && args[0] !== "start") {
  console.error("Use --no-sandbox and --dialog-fixture only with start.");
  process.exitCode = 1;
} else {
  process.exitCode = await new VerifyHelloDesktop(
    noSandbox ? "unsandboxed" : "sandboxed",
    dialogFixture,
  ).run(args.filter((arg) => arg !== "--no-sandbox" && arg !== "--dialog-fixture"));
}
