import { useStackOptions, useThemeColors } from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import type { ReactNode } from "react";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";
import { headingFont } from "./font.ts";
import { tabColors } from "./tab-colors.ts";

const PageArea = withUniwind(SafeAreaView);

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
    <Stack
      screenOptions={useStackOptions({ headingFont })}
      screenLayout={({ children: page }) => <BesideSidebar>{page}</BesideSidebar>}
    >
      <Stack.Screen name={screen} options={{ title }} listeners={{ focus: onFocus }} />
      {children}
    </Stack>
  );
}

function BesideSidebar({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <PageArea edges={["left", "right"]} className="flex-1 bg-background">
        {children}
      </PageArea>
    </SafeAreaProvider>
  );
}

export function useTabColors() {
  const [selected, unselected, bar] = useThemeColors([
    tabColors.selected,
    tabColors.unselected,
    tabColors.bar,
  ]);
  return {
    tintColor: selected,
    backgroundColor: bar,
    iconColor: { default: unselected, selected },
    labelStyle: { default: { color: unselected }, selected: { color: selected } },
    disableIndicator: true,
  };
}
