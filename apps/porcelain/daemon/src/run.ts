import { execFile } from "node:child_process";

export interface Ran {
  stdout: Buffer;
  stderr: string;
}

export class RunError extends Error {
  readonly exitCode: number | undefined;
  readonly missing: boolean;
  readonly timedOut: boolean;
  readonly tooLong: boolean;
  readonly stdout: Buffer;
  readonly stderr: string;

  constructor(
    command: string,
    { stdout, stderr }: Ran,
    error: { code?: string | number | null; killed?: boolean },
  ) {
    super(`${command} failed`);
    this.exitCode = typeof error.code === "number" ? error.code : undefined;
    this.missing = error.code === "ENOENT";
    this.tooLong = error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER";
    this.timedOut = error.killed === true && !this.tooLong;
    this.stdout = stdout;
    this.stderr = stderr;
  }
}

const outputLimit = 64 * 1024 * 1024;

export function run(
  command: string,
  args: readonly string[],
  {
    cwd,
    timeout,
    input = "",
    env = process.env,
  }: { cwd: string; timeout: number; input?: string; env?: NodeJS.ProcessEnv },
): Promise<Ran> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      { cwd, env, timeout, killSignal: "SIGKILL", maxBuffer: outputLimit, encoding: "buffer" },
      (error, stdout, stderr) => {
        const ran = { stdout, stderr: stderr.toString("utf8") };
        if (error) reject(new RunError(command, ran, error));
        else resolve(ran);
      },
    );
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
  });
}

export async function outputOf(
  command: string,
  args: readonly string[],
  options: { cwd: string; timeout: number; env?: NodeJS.ProcessEnv },
) {
  try {
    const { stdout } = await run(command, args, options);
    return stdout.toString("utf8").trim();
  } catch (error) {
    if (error instanceof RunError) return null;
    throw error;
  }
}
