import { useAccountLanguage } from "@quintal/auth/mobile";
import { KeepFirstScreenUnder, useSheets, useStackOptions } from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import type { ReactElement, ReactNode } from "react";
import type { AppEntry } from "./app-entry.ts";
import { useAppIntegrations, useAppScreenViewed } from "./app-integrations.tsx";

const sheetsOverFirstScreen = ["/account"] as const;
const firstRunOptions = { headerShown: false, title: "", headerLargeTitleEnabled: false } as const;

export interface AppStackProps {
  opens: AppEntry;
  home: string;
  besideWelcome?: ReactNode;
  besideAccount?: readonly ReactElement[];
  children: ReactNode;
}

export function AppStack({ opens, home, besideWelcome, besideAccount, children }: AppStackProps) {
  const { t } = useAccountLanguage();
  const viewed = useAppScreenViewed();
  const { startingPoints } = useAppIntegrations();
  const screenOptions = useStackOptions();
  const { screenLayout, sheet } = useSheets();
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
          {besideAccount}
          <Stack.Screen
            name="account"
            options={{ ...sheet(t("settings.title")), headerShown: false }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}
