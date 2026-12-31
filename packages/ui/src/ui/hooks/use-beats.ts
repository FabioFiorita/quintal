import { useState, useSyncExternalStore } from "react";
import { useRenderAgainAt } from "./use-render-again-at.ts";

const subscribeNever = () => () => {};
const onServer = () => 0;

export function useBeatsUnless(still: boolean, count: number, every: number) {
  const [from] = useState(() => Date.now());
  const beat = useSyncExternalStore(
    subscribeNever,
    () => Math.min(count, Math.floor((Date.now() - from) / every)),
    onServer,
  );
  useRenderAgainAt(still || beat >= count ? null : from + (beat + 1) * every);
  return still ? count : beat;
}

export function useLoopUnless(still: boolean, every: number) {
  const [from] = useState(() => Date.now());
  const round = useSyncExternalStore(
    subscribeNever,
    () => Math.floor((Date.now() - from) / every),
    onServer,
  );
  useRenderAgainAt(still ? null : from + (round + 1) * every);
  return still ? 0 : round;
}
