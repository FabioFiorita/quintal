import { useBeatsUnless, useLoopUnless } from "@quintal/ui/web";
import { useReducedMotion } from "motion/react";

export function useBeats(count: number, every: number) {
  return useBeatsUnless(useReducedMotion() === true, count, every);
}

export function useLoop(every: number) {
  return useLoopUnless(useReducedMotion() === true, every);
}
