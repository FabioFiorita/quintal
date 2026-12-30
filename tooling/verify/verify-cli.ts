import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";

export interface VerifyRun {
  directory: string;
  port: number;
  url: string;
}

interface RunningTarget extends VerifyRun {
  pid: number;
}

export interface Launch {
  file: string;
  args: string[];
  cwd: string;
  env?: NodeJS.ProcessEnv;
}

export interface VerifyCommand {
  usage: string;
  run(args: string[], runId: string): Promise<unknown>;
}

/**
 * Runs `features()` from an app's features.ts, which returns what its code defines: screens,
 * each language's titles, events. It's imported by URL when `features` runs, so each app's own
 * tsconfig typechecks it and two products' translation types never meet in one program.
 */
export function featuresCommand(features: URL): VerifyCommand {
  return {
    usage: "features",
    run: async () => {
      const module = (await import(features.href)) as { features: () => unknown };
      return module.features();
    },
  };
}

export async function reservePort() {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not allocate a local port.");
  return {
    port: address.port,
    release: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

function signalGroup(pid: number, signal: NodeJS.Signals | 0) {
  try {
    process.kill(-pid, signal);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ESRCH") return false;
    throw error;
  }
}

async function waitUntil(check: () => boolean | Promise<boolean>, timeout: number) {
  const deadline = Date.now() + timeout;
  do {
    if (await check()) return true;
    await setTimeout(100);
  } while (Date.now() < deadline);
  return false;
}

function validateRunId(id: string) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id)) {
    throw new Error("Choose a run ID made of letters, numbers, underscores or hyphens.");
  }
}

export abstract class VerifyCli {
  constructor(stateRoot: string) {
    this.stateRoot = stateRoot;
  }

  private readonly stateRoot: string;

  protected abstract checkDependencies(): Promise<void>;
  protected abstract launch(run: VerifyRun): Promise<Launch>;
  protected abstract healthy(run: VerifyRun): Promise<boolean>;

  protected get startUsage() {
    return "start";
  }

  /** How long a target may take to pass its health check. */
  protected get healthyWithin() {
    return 15_000;
  }

  protected async cleanup(_directory: string): Promise<void> {
    return;
  }

  protected async targetSpawned(_directory: string, _pid: number): Promise<void> {
    return;
  }

  protected targetCommands(): Record<string, VerifyCommand> {
    return {};
  }

  async run(argv: string[]) {
    const targetCommands = this.targetCommands();
    const commands = new Map<string, VerifyCommand>([
      ["doctor", { usage: "doctor", run: async () => this.doctor() }],
      ["start", { usage: this.startUsage, run: async (_, id) => this.start(id) }],
      ["stop", { usage: "stop", run: async (_, id) => this.stop(id) }],
      ["status", { usage: "status", run: async (_, id) => this.status(id) }],
      ["logs", { usage: "logs", run: async (_, id) => this.logs(id) }],
      ...Object.entries(targetCommands),
    ]);
    const help = [
      "Usage: <command> [--run <id>] [--json] [--help]",
      "Use --run to select an isolated run (default: default).",
      "Commands:",
      ...Array.from(commands.values(), ({ usage }) => `  ${usage}`),
    ].join("\n");

    let json = false;
    try {
      const {
        values,
        positionals: [name, ...args],
      } = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
          run: { type: "string", default: "default" },
          json: { type: "boolean" },
          help: { type: "boolean" },
        },
      });
      json = values.json ?? false;
      const command = name ? commands.get(name) : undefined;
      if (name && !command) throw new Error(`Unknown command "${name}".\n${help}`);
      if (values.help || !command) {
        this.print(command ? `Usage: ${command.usage}\n\n${help}` : help, json);
        return 0;
      }
      validateRunId(values.run);
      if (args.length && !(name && Object.hasOwn(targetCommands, name))) {
        throw new Error(`Unexpected arguments. See ${name} --help.`);
      }
      this.print(await command.run(args, values.run), json);
      return 0;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.print(json ? { error: message } : message, json, !json);
      return 1;
    }
  }

  protected async readRun(id: string): Promise<RunningTarget | undefined> {
    try {
      return JSON.parse(
        await readFile(join(this.stateRoot, id, "run.json"), "utf8"),
      ) as RunningTarget;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }

  private print(result: unknown, json: boolean, error = false) {
    const output =
      !json && typeof result === "string" ? result : JSON.stringify(result, null, json ? 0 : 2);
    (error ? console.error : console.log)(output);
  }

  protected async doctor() {
    await this.checkDependencies();
    return { status: "ready" };
  }

  protected async runDetails(_directory: string, _port: number): Promise<Record<string, unknown>> {
    return {};
  }

  async start(id: string) {
    validateRunId(id);
    const directory = join(this.stateRoot, id);
    await mkdir(this.stateRoot, { recursive: true });
    try {
      await mkdir(directory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      throw new Error(
        `Run "${id}" already exists. Use status or stop --run ${id}, or choose another --run ID.`,
      );
    }

    let pid: number | undefined;
    try {
      await this.checkDependencies();
      const { port, release } = await reservePort();
      const run = { directory, port, url: `http://localhost:${port}` };
      const { file, args, cwd, env } = await this.launch(run).finally(release);
      const log = await open(join(directory, "output.log"), "a");
      try {
        const child = spawn(file, args, {
          cwd,
          env,
          detached: true,
          stdio: ["ignore", log.fd, log.fd],
        });
        await once(child, "spawn");
        pid = child.pid!;
        child.unref();
        await this.targetSpawned(directory, pid);
        const healthy = await waitUntil(() => {
          if (child.exitCode !== null || child.signalCode !== null) {
            throw new Error("The target exited during startup.");
          }
          return this.healthy(run);
        }, this.healthyWithin);
        if (!healthy) throw new Error("The target did not pass its health check.");
      } finally {
        await log.close();
      }

      const pending = join(directory, "run.json.tmp");
      await writeFile(pending, JSON.stringify({ ...run, pid }));
      await rename(pending, join(directory, "run.json"));
      return {
        run: id,
        status: "healthy",
        url: run.url,
        pid,
        ...(await this.runDetails(directory, run.port)),
      };
    } catch (error) {
      const logs = await this.logs(id);
      if (pid) await this.terminate(pid);
      await this.cleanup(directory);
      await rm(directory, { recursive: true, force: true });
      throw new Error(
        `${String(error)}\n${logs}\nFix the startup error and rerun start --run ${id}.`,
      );
    }
  }

  private async terminate(pid: number) {
    if (signalGroup(pid, "SIGTERM") && !(await waitUntil(() => !signalGroup(pid, 0), 3_000))) {
      signalGroup(pid, "SIGKILL");
    }
  }

  async stop(id: string) {
    validateRunId(id);
    const run = await this.readRun(id);
    if (run) {
      await this.terminate(run.pid);
      await this.cleanup(run.directory);
      await rm(run.directory, { recursive: true, force: true });
    } else if (await this.hasDirectory(id)) {
      throw new Error(
        `Run "${id}" is starting. Wait for start to finish, then run stop --run ${id}.`,
      );
    }
    return { run: id, status: "stopped" };
  }

  private async status(id: string) {
    const run = await this.readRun(id);
    if (!run) return { run: id, status: (await this.hasDirectory(id)) ? "starting" : "stopped" };
    const running = signalGroup(run.pid, 0);
    const status =
      running && (await this.healthy(run)) ? "healthy" : running ? "unhealthy" : "exited";
    return {
      run: id,
      status,
      url: run.url,
      pid: run.pid,
      ...(await this.runDetails(run.directory, run.port)),
    };
  }

  private async hasDirectory(id: string) {
    return access(join(this.stateRoot, id)).then(
      () => true,
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return false;
        throw error;
      },
    );
  }

  private async logs(id: string) {
    try {
      return await readFile(join(this.stateRoot, id, "output.log"), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return `No logs for "${id}". Run start --run ${id} first.`;
    }
  }
}
