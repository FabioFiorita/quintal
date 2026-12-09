import { Stack } from "expo-router";

export function medicinePageStackScreen(onFocus: () => void) {
  return (
    <Stack.Screen
      name="medicines/[medicineId]"
      options={{ title: "", headerLargeTitle: false }}
      listeners={{ focus: onFocus }}
    />
  );
}
