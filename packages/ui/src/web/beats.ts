import { useBeatsUnless, useLoopUnless } from "../ui/hooks/use-beats.ts";
import { useMediaQuery } from "../ui/hooks/use-media-query.ts";

const useStill = () => useMediaQuery("(prefers-reduced-motion: reduce)");

export function useBeats(count: number, every: number) {
  return useBeatsUnless(useStill(), count, every);
}

export function useLoop(every: number) {
  return useLoopUnless(useStill(), every);
}
