import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener("change", onChange);
  return () => subscription.remove();
}

function today() {
  return new Intl.DateTimeFormat("en-CA").format(Date.now());
}

export function useToday() {
  return useSyncExternalStore(subscribe, today, today);
}
