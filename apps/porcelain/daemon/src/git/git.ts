import { DaemonError } from "../errors.ts";
import { run, RunError } from "../run.ts";

const gitEnvironment = {
  ...process.env,
  GIT_DIR: undefined,
  GIT_WORK_TREE: undefined,
  GIT_COMMON_DIR: undefined,
  GIT_INDEX_FILE: undefined,
  GIT_OBJECT_DIRECTORY: undefined,
  GIT_PREFIX: undefined,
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
  {
    timeout = readTimeout,
    differs = false,
    input = "",
  }: { timeout?: number; differs?: boolean; input?: string } = {},
) {
  try {
    const { stdout } = await run("git", [...everyCall, ...args], {
      cwd,
      timeout,
      input,
      env: gitEnvironment,
    });
    return stdout;
  } catch (error) {
    if (!(error instanceof RunError)) throw error;
    if (differs && error.exitCode === 1) return error.stdout;
    if (error.tooLong) throw new DaemonError("file_too_large");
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

const foundCommit = /^([0-9a-f]+) commit$/;

export async function commitsOf(cwd: string, refs: readonly string[]) {
  const input = refs.map((ref) => `${ref}^{commit}\n`).join("");
  const format = "--batch-check=%(objectname) %(objecttype)";
  try {
    const answers = (await git(cwd, ["cat-file", format], { input })).split("\n");
    return refs.map((_ref, index) => foundCommit.exec(answers[index] ?? "")?.[1]);
  } catch (error) {
    if (error instanceof DaemonError) return refs.map(() => undefined);
    throw error;
  }
}

export async function commitOf(cwd: string, ref: string) {
  const [commit] = await commitsOf(cwd, [ref]);
  return commit;
}
