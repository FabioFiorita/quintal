import { useEffect, useEffectEvent } from "react";

export function useWhileMounted(start: () => () => void) {
  const mounted = useEffectEvent(start);
  useEffect(() => mounted(), []);
}
