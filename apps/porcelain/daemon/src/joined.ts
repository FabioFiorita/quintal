const running = new WeakMap<object, Map<string, Promise<unknown>>>();

export const runningNow = (owner: object) => [...(running.get(owner)?.keys() ?? [])];

export function joined<Result>(owner: object, key: string, work: () => Promise<Result>) {
  const runs = running.get(owner) ?? new Map<string, Promise<unknown>>();
  running.set(owner, runs);
  const run =
    (runs.get(key) as Promise<Result> | undefined) ?? work().finally(() => runs.delete(key));
  runs.set(key, run);
  return run;
}
