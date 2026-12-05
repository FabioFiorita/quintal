import { useStackOptions } from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import type { ReactNode } from "react";
import { useCSSVariable } from "uniwind";
import { headingFont } from "./font.ts";
import { tabColors } from "./tab-colors.ts";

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
  const [selected, unselected, bar] = useCSSVariable([
    tabColors.selected,
    tabColors.unselected,
    tabColors.bar,
  ]).map((value) => (typeof value === "string" ? value : undefined));
  return {
    tintColor: selected,
    backgroundColor: bar,
    iconColor: { default: unselected, selected },
    labelStyle: { default: { color: unselected }, selected: { color: selected } },
    disableIndicator: true,
  };
}
