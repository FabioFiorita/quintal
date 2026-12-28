import { DaemonError } from "../errors.ts";
import { run, RunError } from "../run.ts";

const inherited = new Set([
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_COMMON_DIR",
  "GIT_INDEX_FILE",
  "GIT_OBJECT_DIRECTORY",
  "GIT_PREFIX",
]);

const gitEnvironment = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !inherited.has(name))),
  GIT_OPTIONAL_LOCKS: "0",
  GIT_TERMINAL_PROMPT: "0",
  LC_ALL: "C",
};

const everyCall = ["--literal-pathspecs", "-c", "core.quotepath=off", "-c", "core.fsmonitor=false"];

const readTimeout = 30_000;
export const networkTimeout = 120_000;

export async function gitBytes(
  cwd: string,
  args: readonly string[],
  { timeout = readTimeout, differs = false }: { timeout?: number; differs?: boolean } = {},
) {
  try {
    const { stdout } = await run("git", [...everyCall, ...args], {
      cwd,
      timeout,
      env: gitEnvironment,
    });
    return stdout;
  } catch (error) {
    if (!(error instanceof RunError)) throw error;
    if (differs && error.exitCode === 1) return error.stdout;
    throw new DaemonError("git_failed", error.stderr.trim() || error.message);
  }
}

export async function git(
  cwd: string,
  args: readonly string[],
  options?: Parameters<typeof gitBytes>[2],
) {
  return (await gitBytes(cwd, args, options)).toString("utf8");
}

export const nulSeparated = (output: string) => output.split("\0").filter(Boolean);

export async function commitOf(cwd: string, ref: string): Promise<string | undefined> {
  try {
    const revision = `${ref}^{commit}`;
    return (
      await git(cwd, ["rev-parse", "--verify", "--quiet", "--end-of-options", revision])
    ).trim();
  } catch (error) {
    if (error instanceof DaemonError) return undefined;
    throw error;
  }
}
