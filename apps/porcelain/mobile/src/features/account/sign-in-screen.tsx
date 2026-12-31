import type { SignInMode } from "@quintal/auth/mobile";
import { Stack } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { ActionScreen, Text } from "../../ui/index.ts";
import { CreateAccountForm } from "./screens.tsx";

export function SignInScreen() {
  const { t } = useLanguage();
  const [mode, setMode] = useState<SignInMode>("signIn");
  const creating = mode === "signUp";
  return (
    <ActionScreen>
      <Stack.Screen options={{ title: t(creating ? "signUp.title" : "signIn.title") }} />
      {creating ? <Text variant="quiet">{t("account.lead")}</Text> : null}
      <CreateAccountForm mode={mode} onModeChange={setMode} />
    </ActionScreen>
  );
}
