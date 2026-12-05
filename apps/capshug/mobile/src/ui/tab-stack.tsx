import { useStackOptions } from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import type { ReactNode } from "react";
import { useCSSVariable } from "uniwind";
import { headingFont } from "./font.ts";

export function TabStack({
  screen,
  title,
  onFocus,
  children,
}: {
  screen: string;
  title: string;
  onFocus: () => void;
  children?: ReactNode;
}) {
  return (
    <Stack screenOptions={useStackOptions({ headingFont })}>
      <Stack.Screen name={screen} options={{ title }} listeners={{ focus: onFocus }} />
      {children}
    </Stack>
  );
}

export function useTabColors() {
  const [primary, quiet, card] = useCSSVariable([
    "--color-primary",
    "--color-muted-foreground",
    "--color-card",
  ]).map((value) => (typeof value === "string" ? value : undefined));
  return {
    tintColor: primary,
    backgroundColor: card,
    labelStyle: { default: { color: quiet }, selected: { color: primary } },
    disableIndicator: true,
  };
}
