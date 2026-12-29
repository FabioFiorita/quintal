import { useIsFocused } from "expo-router";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

function subscribe(listener: () => void) {
  const subscription = AppState.addEventListener("change", listener);
  return () => subscription.remove();
}

const isActive = () => AppState.currentState === "active";

export function useLooking() {
  const active = useSyncExternalStore(subscribe, isActive, isActive);
  return useIsFocused() && active;
}
