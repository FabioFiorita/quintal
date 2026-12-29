import { spawn } from "node:child_process";
import { once } from "node:events";
import { realpathSync, statSync } from "node:fs";
import { constants, homedir, setPriority, tmpdir } from "node:os";
import { sep } from "node:path";
import type { Writable } from "node:stream";
import { SetupError } from "../config.ts";
import { run } from "../run.ts";

const outputKept = 3000;

export interface Broken {
  file: string;
  content: string;
}

export interface Outcome {
  passed: boolean;
  cut: boolean;
  took: number;
  output: string;
}

export type RunTests = (limit: number, broken?: readonly Broken[]) => Promise<Outcome>;

async function requireBubblewrap() {
  const help = await run("bwrap", ["--help"], { cwd: "/", timeout: 5000 }).catch(() => undefined);
  if (help?.stdout.includes("--tmp-overlay")) return;
  throw new SetupError(
    "Nothing ran. This needs Linux with bubblewrap 0.11 or newer, which keeps your files as they are.",
  );
}

function boxed(root: string, broken: readonly Broken[]) {
  const written = [homedir(), root, "/tmp", tmpdir()].map((path) => realpathSync(path));
  const layers = [...new Set(written)].filter(
    (path) => !written.some((other) => path.startsWith(`${other}${sep}`)),
  );
  return [
    ["--ro-bind", "/", "/", "--dev-bind", "/dev", "/dev", "--proc", "/proc", "--tmpfs", "/run"],
    layers.flatMap((path) => ["--overlay-src", path, "--tmp-overlay", path]),
    broken.flatMap(({ file }, index) => {
      const mode = (statSync(file).mode & 0o777).toString(8);
      return ["--perms", mode, "--ro-bind-data", String(index + 3), file];
    }),
    ["--unshare-net", "--unshare-pid", "--die-with-parent", "--new-session"],
  ].flat();
}

export async function openBox(root: string, command: string): Promise<RunTests> {
  await requireBubblewrap();
  setPriority(constants.priority.PRIORITY_LOW);
  const here = process.cwd();
  const cwd = `${here}${sep}`.startsWith(`${root}${sep}`) ? here : root;
  return async (limit, broken = []) => {
    const started = performance.now();
    const child = spawn("bwrap", [...boxed(root, broken), "sh", "-c", command], {
      cwd,
      stdio: ["ignore", "pipe", "pipe", ...broken.map(() => "pipe" as const)],
      timeout: Math.max(1, Math.round(limit)),
      killSignal: "SIGKILL",
    });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream?.setEncoding("utf8").on("data", (text: string) => {
        output = `${output}${text}`.slice(-outputKept);
      });
    }
    for (const [index, { content }] of broken.entries()) {
      const file = child.stdio[index + 3] as Writable;
      file.on("error", () => {});
      file.end(content);
    }
    const [exitCode] = (await once(child, "close")) as [number | null];
    const took = performance.now() - started;
    return { passed: exitCode === 0, cut: exitCode === null, took, output };
  };
}
