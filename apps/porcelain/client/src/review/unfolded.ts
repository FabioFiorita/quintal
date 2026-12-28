import { useSyncExternalStore } from "react";

let unfolded: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function fold(key: string) {
  const next = new Set(unfolded);
  if (!next.delete(key)) next.add(key);
  unfolded = next;
  for (const listener of listeners) listener();
}

export function useUnfolded() {
  const keys = useSyncExternalStore(
    subscribe,
    () => unfolded,
    () => unfolded,
  );
  return { unfolded: keys, fold };
}
