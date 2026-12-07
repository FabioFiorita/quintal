import { useState, useSyncExternalStore } from "react";
import { useRenderAgainAt } from "../ui/hooks/use-render-again-at.ts";
import { partsDrawnAt } from "./parts-drawn.ts";
import { useReducedMotion } from "./reduced-motion.ts";

const subscribeNever = () => () => {};

export function useDrawnInTurn(parts: number, every: number) {
  const [from] = useState(() => Date.now());
  const drawing = { parts, every, from };
  const drawn = useSyncExternalStore(subscribeNever, () => partsDrawnAt(drawing, Date.now()));
  const whole = useReducedMotion();
  useRenderAgainAt(!whole && drawn < parts ? from + drawn * every : null);
  return whole ? parts : drawn;
}
