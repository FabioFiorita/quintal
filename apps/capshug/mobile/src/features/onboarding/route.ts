import type { NativeStackNavigationOptions } from "expo-router";

export const onboardingRoute = {
  headerShown: false,
  title: "",
  headerLargeTitle: false,
} as const satisfies NativeStackNavigationOptions;
