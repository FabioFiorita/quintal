export function createScheduler() {
  const planned = new Set<() => void>();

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
        (begin) => setTimeout(begin, milliseconds),
        () => {
          cancel();
          void work();
        },
      );
      return cancel;
    },
    every: (milliseconds: number, work: () => Promise<void> | void) =>
      plan(
        (begin) => setInterval(begin, milliseconds),
        () => void work(),
      ),
    stop() {
      for (const cancel of planned) cancel();
    },
  };
}

export type Scheduler = ReturnType<typeof createScheduler>;

export const pause = (milliseconds: number) =>
  new Promise<void>((resolve) => void setTimeout(resolve, milliseconds));
