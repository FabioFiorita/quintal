export function createScheduler() {
  const timers = new Set<NodeJS.Timeout>();
  return {
    later(wait: number, run: () => Promise<void>) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        void run();
      }, wait).unref();
      timers.add(timer);
    },
    stop() {
      for (const timer of timers) clearTimeout(timer);
    },
  };
}
