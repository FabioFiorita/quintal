import { focusManager } from "@tanstack/react-query";
import { isTransient } from "./errors.ts";

type Follow = (refresh: () => void) => () => void;

const whenTheAppReturns: Follow = (refresh) =>
  focusManager.subscribe((focused) => {
    if (focused) refresh();
  });

export function keepCurrent(
  write: () => Promise<void>,
  {
    ready,
    follow,
    report,
  }: {
    readonly ready: Promise<unknown>;
    readonly follow: readonly Follow[];
    readonly report: (error: unknown) => void;
  },
) {
  let running: Promise<void> | null = null;
  let again = false;

  async function writeUntilSettled() {
    await ready;
    do {
      again = false;
      await write().catch((error: unknown) => {
        if (!isTransient(error)) report(error);
      });
    } while (again);
  }

  function refresh() {
    if (running) {
      again = true;
      return running;
    }
    running = writeUntilSettled().finally(() => {
      running = null;
    });
    return running;
  }

  const stops = [whenTheAppReturns, ...follow].map((listen) => listen(() => void refresh()));
  void refresh();
  return {
    refresh,
    stop: () => {
      for (const stop of stops) stop();
    },
  };
}
