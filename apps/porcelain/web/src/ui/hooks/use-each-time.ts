import { useEffect, useEffectEvent } from "react";

export function useEachTime(changes: string, act: () => void) {
  const run = useEffectEvent(act);
  useEffect(() => run(), [changes]);
}
