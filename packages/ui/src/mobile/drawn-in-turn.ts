import { useState, useSyncExternalStore } from "react";
import { useRenderAgainAt } from "../ui/hooks/use-render-again-at.ts";
import { useReducedMotion } from "./reduced-motion.ts";

interface Drawing {
  parts: number;
  every: number;
  from: number;
}

const subscribeNever = () => () => {};

export function partsDrawnAt({ parts, every, from }: Drawing, now: number) {
  return Math.min(parts, 1 + Math.max(0, Math.floor((now - from) / every)));
}

export function useDrawnInTurn(parts: number, every: number) {
  const [from] = useState(() => Date.now());
  const drawing = { parts, every, from };
  const drawn = useSyncExternalStore(subscribeNever, () => partsDrawnAt(drawing, Date.now()));
  const whole = useReducedMotion();
  useRenderAgainAt(!whole && drawn < parts ? from + drawn * every : null);
  return whole ? parts : drawn;
}
