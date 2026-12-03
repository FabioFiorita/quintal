import type { HapticEvent, Haptics } from "./haptics.ts";

export function createLocalHaptics(onTap?: (event: HapticEvent) => void) {
  const taps: "light"[] = [];
  const haptics: Haptics = {
    tap: (event) => {
      taps.push("light");
      onTap?.(event);
    },
  };
  return { haptics, read: () => [...taps] };
}
