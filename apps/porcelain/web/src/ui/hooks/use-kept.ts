import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useKept<Value extends string>(
  key: string,
  values: readonly [Value, ...Value[]],
): readonly [Value, (value: Value) => void] {
  const kept = useSyncExternalStore(subscribe, () => window.localStorage.getItem(key));
  const keep = (value: Value) => {
    window.localStorage.setItem(key, value);
    for (const listener of listeners) listener();
  };
  return [values.find((value) => value === kept) ?? values[0], keep];
}
