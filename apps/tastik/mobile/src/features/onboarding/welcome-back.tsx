import { ScenePanel } from "@quintal/onboarding/mobile";
import { View } from "react-native";
import { Tally, useLanguage } from "../../ui/index.ts";
import { CreateAccountForm } from "../account/screens.tsx";
import { WelcomeBack } from "../import/screens.ts";

export function WelcomeBackScreen() {
  const { t } = useLanguage();
  return (
    <WelcomeBack
      scene={<TallyScene />}
      highlights={[
        {
          icon: "devices",
          title: t("welcomeBack.highlightDevicesTitle"),
          detail: t("welcomeBack.highlightDevicesDetail"),
        },
        {
          icon: "shared",
          title: t("welcomeBack.highlightSyncTitle"),
          detail: t("welcomeBack.highlightSyncDetail"),
        },
        {
          icon: "smartAdd",
          title: t("welcomeBack.highlightAiTitle"),
          detail: t("welcomeBack.highlightAiDetail"),
        },
      ]}
      Account={CreateAccountForm}
    />
  );
}

function TallyScene() {
  return (
    <ScenePanel>
      <View className="items-center">
        <Tally count={5} width={96} />
      </View>
    </ScenePanel>
  );
}
