import { useEntry } from "@quintal/phone";
import { useSession } from "@capshug/client";
import type { ComponentProps } from "react";
import { LoadingWhile, useLanguage } from "../../ui/index.ts";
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
      Account={WelcomeBackAccount}
    />
  );
}

function WelcomeBackAccount({
  mode,
  onModeChange,
}: Omit<ComponentProps<typeof CreateAccountForm>, "onStart">) {
  const { t } = useLanguage();
  const session = useSession();
  const { ready } = useEntry();
  return (
    <LoadingWhile
      waiting={session.data?.account.emailVerified === true && !ready}
      label={t("app.title")}
    >
      <CreateAccountForm onStart={() => {}} mode={mode} onModeChange={onModeChange} />
    </LoadingWhile>
  );
}
