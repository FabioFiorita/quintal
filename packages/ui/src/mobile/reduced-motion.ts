import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

let reduced = false;
let asked = false;
const listeners = new Set<() => void>();

function settle(value: boolean) {
  reduced = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  if (!asked) {
    asked = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(settle);
    AccessibilityInfo.addEventListener("reduceMotionChanged", settle);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => reduced);
}
