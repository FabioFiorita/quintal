import { useWhenReady } from "@quintal/ui/mobile";
import { Uniwind, useUniwind } from "uniwind";

export function useTheme(theme: "system" | "light" | "dark" | undefined) {
  useWhenReady(theme, (chosen) => Uniwind.setTheme(chosen));
}

export const useDark = () => useUniwind().theme === "dark";
