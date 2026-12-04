import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

const second = 1000;

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener("change", onChange);
  return () => subscription.remove();
}

function today() {
  return new Intl.DateTimeFormat("en-CA").format(Date.now());
}

function thisSecond() {
  return new Date(Math.floor(Date.now() / second) * second).toISOString();
}

export function useToday() {
  return useSyncExternalStore(subscribe, today, today);
}

export function useNow() {
  return useSyncExternalStore(subscribe, thisSecond, thisSecond);
}
