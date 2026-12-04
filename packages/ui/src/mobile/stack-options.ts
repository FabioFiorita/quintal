import type { NativeStackNavigationOptions } from "expo-router";
import { useCSSVariable } from "uniwind";

export function useStackOptions({
  headingFont,
}: { headingFont?: string } = {}): NativeStackNavigationOptions {
  const [background, foreground] = useCSSVariable(["--color-background", "--color-foreground"]);
  const color = (value: string | number | undefined) =>
    typeof value === "string" ? value : undefined;
  return {
    headerLargeTitle: true,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: color(background) },
    headerLargeStyle: { backgroundColor: color(background) },
    headerTintColor: color(foreground),
    headerTitleStyle: { fontFamily: headingFont, color: color(foreground) },
    headerLargeTitleStyle: { fontFamily: headingFont, color: color(foreground) },
    contentStyle: { backgroundColor: color(background) },
  };
}
