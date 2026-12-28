import type { LocalDaemon, LocalDaemonMode, LocalDaemonProblem } from "@porcelain/contracts";

export interface Runner {
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): Promise<boolean>;
}

type RunningMode = Exclude<LocalDaemonMode, "off">;

export class LocalDaemonError extends Error {
  readonly problem: LocalDaemonProblem;

  constructor(problem: LocalDaemonProblem, detail?: string) {
    super(detail);
    this.problem = problem;
  }
}

function problemWith(error: unknown): Pick<LocalDaemon, "problem" | "detail"> {
  const problem = error instanceof LocalDaemonError ? error.problem : "not_started";
  const detail = error instanceof Error ? error.message : String(error);
  return detail ? { problem, detail } : { problem };
}

export function localDaemon({
  mode: kept,
  runners,
  keep,
  answers,
  address,
}: {
  mode: LocalDaemonMode;
  runners: Readonly<Record<RunningMode, Runner>>;
  keep: (mode: LocalDaemonMode) => void;
  answers: () => Promise<boolean>;
  address: () => string | null;
}) {
  let now: LocalDaemon = { mode: kept, state: "stopped", address: null };
  let work: Promise<unknown> = Promise.resolve();

  const isUp = async (mode: RunningMode) => (await runners[mode].isRunning()) && (await answers());

  async function stop(runner: Runner) {
    await runner.stop().catch((error: unknown) => {
      throw new LocalDaemonError("not_stopped", problemWith(error).detail);
    });
  }

  async function start(runner: Runner) {
    await stop(runner);
    if (await answers()) throw new LocalDaemonError("already_running", address() ?? undefined);
    await runner.start().catch(async (error: unknown) => {
      await stop(runner);
      throw error;
    });
  }

  async function apply(mode: LocalDaemonMode): Promise<LocalDaemon> {
    if (mode !== "open") await stop(runners.open);
    if (mode !== "always") await stop(runners.always);
    if (mode === "off") return { mode, state: "stopped", address: null };
    if (!(await isUp(mode))) await start(runners[mode]);
    return { mode, state: "running", address: address() };
  }

  function run(mode: LocalDaemonMode) {
    const next = work.then(async () => {
      now = { mode, state: "starting", address: null };
      now = await apply(mode).catch((error: unknown): LocalDaemon => ({
        mode,
        state: "failed",
        address: null,
        ...problemWith(error),
      }));
      return now;
    });
    work = next;
    return next;
  }

  void run(kept);

  return {
    run(mode: LocalDaemonMode) {
      keep(mode);
      return run(mode);
    },
    async read() {
      const seen = now;
      if (seen.mode === "off" || seen.state === "starting") return now;
      const { mode } = seen;
      const up = await isUp(mode);
      if (now === seen && up !== (seen.state === "running")) {
        now = up
          ? { mode, state: "running", address: address() }
          : { mode, state: "failed", address: null, problem: "not_started" };
      }
      return now;
    },
    settled: () => work,
    async quit() {
      await runners.open.stop();
      await work;
      await runners.open.stop();
    },
  };
}
