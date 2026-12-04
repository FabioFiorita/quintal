import { useStackOptions } from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import { useCSSVariable } from "uniwind";

export function TabStack({
  screen,
  title,
  onFocus,
}: {
  screen: string;
  title: string;
  onFocus: () => void;
}) {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name={screen} options={{ title }} listeners={{ focus: onFocus }} />
    </Stack>
  );
}

export function useTabTint() {
  const [primary] = useCSSVariable(["--color-primary"]);
  return typeof primary === "string" ? primary : undefined;
}
