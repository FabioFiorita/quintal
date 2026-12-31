import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import type { Runner } from "@porcelain/daemon/background";

const patience = { start: 20_000, stop: 5_000 } as const;

export function companion({
  spawn,
  lastWords,
}: {
  spawn: () => Promise<ChildProcess>;
  lastWords: () => string;
}): Runner {
  let child: ChildProcess | undefined;
  const isAlive = ({ pid, exitCode, signalCode }: ChildProcess) =>
    pid !== undefined && exitCode === null && signalCode === null;

  return {
    async start() {
      const started = await spawn();
      child = started;
      const ended = once(started, "exit").then(() => {
        throw new Error(lastWords());
      });
      const signal = AbortSignal.timeout(patience.start);
      const ready = once(started, "message", { signal }).catch(() => {
        throw new Error(lastWords());
      });
      await Promise.race([ready, ended]);
    },
    async stop() {
      const running = child;
      child = undefined;
      if (!running || !isAlive(running)) return;
      const ended = once(running, "exit");
      running.kill("SIGTERM");
      const late = once(AbortSignal.timeout(patience.stop), "abort").then(() =>
        running.kill("SIGKILL"),
      );
      await Promise.race([ended, late.then(() => ended)]);
    },
    isRunning: async () => child !== undefined && isAlive(child),
  };
}
