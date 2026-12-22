import type { NativeStackNavigationOptions } from "expo-router";

export const onboardingRoute = {
  headerShown: false,
  title: "",
  headerLargeTitleEnabled: false,
} as const satisfies NativeStackNavigationOptions;
