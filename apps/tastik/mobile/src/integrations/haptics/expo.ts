import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import type { Haptics } from "./haptics.ts";

export function createExpoHaptics(): Haptics {
  return {
    tap: () => {
      void impactAsync(ImpactFeedbackStyle.Light).catch(() => undefined);
    },
  };
}
