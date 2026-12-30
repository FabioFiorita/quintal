import { useEffectEvent, useLayoutEffect } from "react";

export function useBeforeRemoval(run: () => void) {
  const removed = useEffectEvent(run);
  useLayoutEffect(() => () => removed(), []);
}
