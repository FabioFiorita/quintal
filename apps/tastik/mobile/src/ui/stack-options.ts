import type { NativeStackNavigationOptions } from "expo-router";
import { useCSSVariable } from "uniwind";

export function useStackOptions(): NativeStackNavigationOptions {
  const [ground, text] = useCSSVariable(["--color-ground", "--color-text"]);
  const color = (value: string | number | undefined) =>
    typeof value === "string" ? value : undefined;
  return {
    headerLargeTitle: true,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: color(ground) },
    headerLargeStyle: { backgroundColor: color(ground) },
    headerTintColor: color(text),
    headerTitleStyle: { fontFamily: "Schibsted Grotesk", color: color(text) },
    headerLargeTitleStyle: { fontFamily: "Schibsted Grotesk", color: color(text) },
    contentStyle: { backgroundColor: color(ground) },
  };
}
