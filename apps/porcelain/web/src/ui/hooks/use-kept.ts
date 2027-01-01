import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function keptIn<Value extends string>(key: string, values: readonly [Value, ...Value[]]) {
  const kept = window.localStorage.getItem(key);
  return values.find((value) => value === kept) ?? values[0];
}

export function keepIn(key: string, value: string) {
  window.localStorage.setItem(key, value);
  for (const listener of listeners) listener();
}

export function useKept<Value extends string>(
  key: string,
  values: readonly [Value, ...Value[]],
): readonly [Value, (value: Value) => void] {
  const kept = useSyncExternalStore(subscribe, () => keptIn(key, values));
  return [kept, (value) => keepIn(key, value)];
}
