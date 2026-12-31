import { usePaywallOptions } from "@quintal/ui/mobile";
import { Stack, type NativeStackNavigationOptions } from "expo-router";
import { AppStack, type AppStackProps } from "./app-stack.tsx";
import { useSharedScreenViewed } from "./integrations.tsx";

export function PhoneStack({
  paywall,
  ...app
}: Omit<AppStackProps, "besideAccount"> & { paywall: NativeStackNavigationOptions }) {
  const viewed = useSharedScreenViewed();
  const paywallOptions = usePaywallOptions(paywall);
  return (
    <AppStack
      {...app}
      besideAccount={[
        <Stack.Screen
          key="subscribe"
          name="subscribe"
          options={paywallOptions}
          listeners={{ focus: viewed("paywall") }}
        />,
        <Stack.Screen
          key="import"
          name="import"
          options={{ title: "", headerLargeTitleEnabled: false, gestureEnabled: false }}
          listeners={{ focus: viewed("import") }}
        />,
      ]}
    />
  );
}
