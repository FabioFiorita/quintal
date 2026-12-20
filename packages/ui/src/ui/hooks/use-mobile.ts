import { useMediaQuery } from "./use-media-query.ts";

const mobileBreakpoint = 768;

export function useIsMobile() {
  return useMediaQuery(`(max-width: ${mobileBreakpoint - 1}px)`);
}
