import { useEffect } from "react";

export function useRegistered<Value>(
  value: Value | undefined,
  register: (value: Value) => () => void,
) {
  useEffect(() => (value === undefined ? undefined : register(value)), [value, register]);
}
