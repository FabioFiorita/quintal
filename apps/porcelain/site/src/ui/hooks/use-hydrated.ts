import { useSyncExternalStore } from "react";

const never = () => () => undefined;

export function useHydrated() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
