import { useState, type ComponentProps } from "react";
import { View } from "react-native";
import { ActionScreen, Text, useLanguage } from "../../ui/index.ts";
import { CreateAccountForm } from "../account/screens.tsx";

type Mode = ComponentProps<typeof CreateAccountForm>["mode"];

export function InvitedScreen() {
  const { t } = useLanguage();
  const [mode, setMode] = useState<Mode>("signUp");
  return (
    <ActionScreen>
      <View className="gap-5">
        <View className="gap-2">
          <Text variant="title">
            {t(mode === "signIn" ? "welcomeBack.accountSignInTitle" : "welcomeBack.accountTitle")}
          </Text>
          <Text variant="quiet">{t("onboarding.invited.lead")}</Text>
        </View>
        <CreateAccountForm mode={mode} onModeChange={setMode} />
      </View>
    </ActionScreen>
  );
}
