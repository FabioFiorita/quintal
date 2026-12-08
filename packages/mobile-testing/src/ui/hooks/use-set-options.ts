import { useLayoutEffect } from "react";

export function useSetOptions<Value>(value: Value | undefined, set: (value: Value) => void) {
  useLayoutEffect(() => {
    if (value !== undefined) set(value);
  }, [value]);
}
