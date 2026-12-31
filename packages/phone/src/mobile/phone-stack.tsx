import { usePaywallOptions } from "@quintal/ui/mobile";
import { Stack, type NativeStackNavigationOptions } from "expo-router";
import type { ReactNode } from "react";
import { AppStack } from "./app-stack.tsx";
import type { Entry } from "./entry.ts";
import { useSharedScreenViewed } from "./integrations.tsx";

const firstRunOptions = { headerShown: false, title: "", headerLargeTitleEnabled: false } as const;

export function PhoneStack({
  opens,
  home,
  paywall,
  besideWelcome,
  children,
}: {
  opens: Entry;
  home: string;
  paywall: NativeStackNavigationOptions;
  besideWelcome?: ReactNode;
  children: ReactNode;
}) {
  const viewed = useSharedScreenViewed();
  const paywallOptions = usePaywallOptions(paywall);
  return (
    <AppStack
      opens={opens}
      home={home}
      beforeHome={(redirectTo) => (
        <Stack.Protected guard={opens.welcomes} redirectTo={redirectTo}>
          <Stack.Screen
            name="welcome"
            options={firstRunOptions}
            listeners={{ focus: viewed("onboarding") }}
          />
          {besideWelcome}
        </Stack.Protected>
      )}
      besideAccount={
        <>
          <Stack.Screen
            name="subscribe"
            options={paywallOptions}
            listeners={{ focus: viewed("paywall") }}
          />
          <Stack.Screen
            name="import"
            options={{ title: "", headerLargeTitleEnabled: false, gestureEnabled: false }}
            listeners={{ focus: viewed("import") }}
          />
        </>
      }
    >
      {children}
    </AppStack>
  );
}
