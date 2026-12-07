import { useEffect } from "react";
import { AppState } from "react-native";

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
