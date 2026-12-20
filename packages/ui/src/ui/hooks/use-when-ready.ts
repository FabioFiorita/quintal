import { useEffect, useEffectEvent } from "react";

export function useWhenReady<Key>(key: Key | undefined, run: (key: Key) => void) {
  const ready = useEffectEvent(run);
  useEffect(() => {
    if (key !== undefined) ready(key);
  }, [key]);
}
