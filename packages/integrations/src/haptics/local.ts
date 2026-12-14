import type { HapticEvent, Haptics } from "./haptics.ts";

export type RecordedHaptic = "light" | "selection" | "success";

function feedbackFor(event: HapticEvent): RecordedHaptic {
  switch (event) {
    case "tick":
    case "step":
      return "light";
    case "select":
      return "selection";
    case "success":
      return "success";
  }
}

export function createLocalHaptics(onTap?: (event: HapticEvent) => void) {
  const taps: RecordedHaptic[] = [];
  const haptics: Haptics = {
    tap: (event) => {
      taps.push(feedbackFor(event));
      onTap?.(event);
    },
  };
  return { haptics, read: () => [...taps] };
}
