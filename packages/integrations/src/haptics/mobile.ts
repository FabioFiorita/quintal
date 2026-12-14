import {
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
  selectionAsync,
} from "expo-haptics";
import type { HapticEvent, Haptics } from "./haptics.ts";

function fire(event: HapticEvent) {
  switch (event) {
    case "tick":
    case "step":
      return impactAsync(ImpactFeedbackStyle.Light);
    case "select":
      return selectionAsync();
    case "success":
      return notificationAsync(NotificationFeedbackType.Success);
  }
}

export function createExpoHaptics(): Haptics {
  return {
    tap: (event) => {
      void fire(event).catch(() => undefined);
    },
  };
}
