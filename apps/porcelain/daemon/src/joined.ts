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

interface Turn {
  now: Promise<unknown>;
  next?: Promise<unknown> | undefined;
}

const turns = new WeakMap<object, Map<string, Turn>>();

export function inTurn<Result>(
  owner: object,
  key: string,
  work: () => Promise<Result>,
): Promise<Result> {
  const all = turns.get(owner) ?? new Map<string, Turn>();
  turns.set(owner, all);
  const turn = all.get(key);
  if (turn?.next) return turn.next as Promise<Result>;
  const begin = (): Promise<Result> => {
    const run = work().finally(() => {
      if (!all.get(key)?.next) all.delete(key);
    });
    all.set(key, { now: run });
    return run;
  };
  if (!turn) return begin();
  const next = turn.now.then(begin, begin);
  turn.next = next;
  return next;
}
