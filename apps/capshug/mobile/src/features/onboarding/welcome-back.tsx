import { useLanguage } from "../../ui/index.ts";
import { WelcomeBack } from "../import/screens.ts";
import { CreateAccountForm } from "../account/screens.tsx";
import { HeartScene } from "./scenes.tsx";

export function WelcomeBackScreen() {
  const { t } = useLanguage();
  return (
    <WelcomeBack
      scene={<HeartScene />}
      highlights={[
        {
          icon: "sync",
          title: t("welcomeBack.highlightSyncTitle"),
          detail: t("welcomeBack.highlightSyncDetail"),
        },
        {
          icon: "camera",
          title: t("welcomeBack.highlightAiTitle"),
          detail: t("welcomeBack.highlightAiDetail"),
        },
        {
          icon: "file",
          title: t("welcomeBack.highlightProgressTitle"),
          detail: t("welcomeBack.highlightProgressDetail"),
        },
      ]}
      Account={CreateAccountForm}
    />
  );
}
