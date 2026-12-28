import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import type { Runner } from "./local-daemon.ts";

const patience = 5_000;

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
      await Promise.race([once(started, "message"), ended]);
    },
    async stop() {
      const running = child;
      child = undefined;
      if (!running || !isAlive(running)) return;
      const ended = once(running, "exit");
      running.kill("SIGTERM");
      const late = once(AbortSignal.timeout(patience), "abort").then(() => running.kill("SIGKILL"));
      await Promise.race([ended, late.then(() => ended)]);
    },
    isRunning: async () => child !== undefined && isAlive(child),
  };
}
