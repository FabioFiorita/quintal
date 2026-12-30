import type {
  AccountLink,
  LocalDaemon,
  LocalDaemonMode,
  LocalDaemonProblem,
} from "@porcelain/contracts";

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
  account,
  address,
}: {
  mode: LocalDaemonMode;
  runners: Readonly<Record<RunningMode, Runner>>;
  keep: (mode: LocalDaemonMode) => void;
  account: () => Promise<AccountLink | null>;
  address: () => string | null;
}) {
  let now: LocalDaemon = { mode: kept, state: "stopped", linkedTo: null };
  let work: Promise<unknown> = Promise.resolve();

  const linkedTo = (link: AccountLink) => (link.status === "linked" ? link.email : null);
  const linkOf = async (mode: RunningMode) =>
    (await runners[mode].isRunning()) ? account() : null;

  async function stop(runner: Runner) {
    await runner.stop().catch((error: unknown) => {
      throw new LocalDaemonError("not_stopped", problemWith(error).detail);
    });
  }

  async function start(runner: Runner) {
    await stop(runner);
    if (await account()) throw new LocalDaemonError("already_running", address() ?? undefined);
    await runner.start().catch(async (error: unknown) => {
      await stop(runner);
      throw error;
    });
  }

  async function apply(mode: LocalDaemonMode): Promise<LocalDaemon> {
    if (mode !== "open") await stop(runners.open);
    if (mode !== "always") await stop(runners.always);
    if (mode === "off") return { mode, state: "stopped", linkedTo: null };
    if (!(await linkOf(mode))) await start(runners[mode]);
    const link = await account();
    return { mode, state: "running", linkedTo: link && linkedTo(link) };
  }

  function run(mode: LocalDaemonMode) {
    const next = work.then(async () => {
      now = { mode, state: "starting", linkedTo: null };
      now = await apply(mode).catch((error: unknown): LocalDaemon => ({
        mode,
        state: "failed",
        linkedTo: null,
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
      const link = await linkOf(mode);
      if (now !== seen) return now;
      if (link) now = { mode, state: "running", linkedTo: linkedTo(link) };
      else if (seen.state === "running") {
        now = { mode, state: "failed", linkedTo: null, problem: "not_started" };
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
