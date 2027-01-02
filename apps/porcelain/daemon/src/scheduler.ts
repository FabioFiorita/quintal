export function createScheduler() {
  const planned = new Set<() => void>();
  const working = new Set<Promise<void>>();

  function begin(work: () => Promise<void> | void) {
    const run = Promise.resolve(work()).finally(() => working.delete(run));
    working.add(run);
  }

  function plan(start: (work: () => void) => NodeJS.Timeout, work: () => void) {
    const timer = start(work);
    timer.unref();
    const cancel = () => {
      clearTimeout(timer);
      planned.delete(cancel);
    };
    planned.add(cancel);
    return cancel;
  }

  return {
    later(milliseconds: number, work: () => Promise<void> | void) {
      const cancel = plan(
        (start) => setTimeout(start, milliseconds),
        () => {
          cancel();
          begin(work);
        },
      );
      return cancel;
    },
    every: (milliseconds: number, work: () => Promise<void> | void) =>
      plan(
        (start) => setInterval(start, milliseconds),
        () => begin(work),
      ),
    async stop() {
      for (const cancel of planned) cancel();
      await Promise.all(working);
    },
  };
}

export type Scheduler = ReturnType<typeof createScheduler>;

export const pause = (milliseconds: number) =>
  new Promise<void>((resolve) => void setTimeout(resolve, milliseconds));
