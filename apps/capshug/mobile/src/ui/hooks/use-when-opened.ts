import { useEffect } from "react";
import { AppState } from "react-native";

/** Runs when the app is on the screen, then each time it comes back, while the key stays the same. */
export function useWhenOpened(key: string | undefined, run: (key: string) => void) {
  useEffect(() => {
    if (key === undefined) return;
    if (AppState.currentState === "active") run(key);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") run(key);
    });
    return () => subscription.remove();
  }, [key]);
}
