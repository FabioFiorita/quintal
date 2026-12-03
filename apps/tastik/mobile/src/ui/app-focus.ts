import { focusManager } from "@tanstack/react-query";
import { AppState } from "react-native";

export function refetchWhenAppReturns() {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener("change", (state) =>
      setFocused(state === "active"),
    );
    return () => subscription.remove();
  });
}
