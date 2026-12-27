import { useAccountLanguage } from "@quintal/auth/mobile";
import {
  KeepFirstScreenUnder,
  usePaywallOptions,
  useSheets,
  useStackOptions,
} from "@quintal/ui/mobile";
import { Stack, type NativeStackNavigationOptions } from "expo-router";
import type { ReactNode } from "react";
import type { Entry } from "./entry.ts";
import { useSharedIntegrations, useSharedScreenViewed } from "./integrations.tsx";

const sheetsOverFirstScreen = ["/account"] as const;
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
  const { t } = useAccountLanguage();
  const viewed = useSharedScreenViewed();
  const { startingPoints } = useSharedIntegrations();
  const screenOptions = useStackOptions();
  const { screenLayout, sheet } = useSheets();
  const paywallOptions = usePaywallOptions(paywall);
  const { firstScreen, ready } = opens;
  const redirectTo = firstScreen === "/" ? home : firstScreen.slice(1);
  return (
    <>
      <KeepFirstScreenUnder
        sheets={sheetsOverFirstScreen}
        firstScreen={firstScreen}
        allowed={ready}
      />
      {startingPoints ? <startingPoints.OpenScreen /> : null}
      <Stack screenOptions={screenOptions} screenLayout={screenLayout}>
        <Stack.Protected guard={opens.signsIn} redirectTo={redirectTo}>
          <Stack.Screen
            name="sign-in"
            options={{ title: t("signIn.title"), headerLargeTitleEnabled: false }}
            listeners={{ focus: viewed("sign-in") }}
          />
          <Stack.Screen
            name="forgot-password"
            options={{ title: t("forgot.title"), headerLargeTitleEnabled: false }}
          />
          <Stack.Screen
            name="two-step-code"
            options={{ title: t("twoStep.title"), headerLargeTitleEnabled: false }}
          />
        </Stack.Protected>
        <Stack.Protected guard={opens.confirmsEmail} redirectTo={redirectTo}>
          <Stack.Screen
            name="verify-email"
            options={{ title: t("verifyEmail.title"), headerShown: false }}
            listeners={{ focus: viewed("verify-email") }}
          />
        </Stack.Protected>
        <Stack.Protected guard={opens.welcomes} redirectTo={redirectTo}>
          <Stack.Screen
            name="welcome"
            options={firstRunOptions}
            listeners={{ focus: viewed("onboarding") }}
          />
          {besideWelcome}
        </Stack.Protected>
        <Stack.Protected guard={opens.reads} redirectTo={redirectTo}>
          {children}
        </Stack.Protected>
        <Stack.Protected guard={ready} redirectTo={redirectTo}>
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
          <Stack.Screen
            name="account"
            options={{ ...sheet(t("settings.title")), headerShown: false }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}
