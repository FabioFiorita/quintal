import { AppState } from "react-native";

export function subscribeToAppReturns(onChange: () => void) {
  const subscription = AppState.addEventListener("change", onChange);
  return () => subscription.remove();
}
