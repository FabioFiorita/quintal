import { useState } from "react";
import type { AccountMode } from "@quintal/onboarding/web";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { invitedWelcome } from "../../invited.ts";
import { OnboardingAccount } from "./account.tsx";

export function InvitedScreen() {
  const { t } = useLanguage();
  const [mode, setMode] = useState<AccountMode>("signUp");
  return (
    <AppPage
      title={t(mode === "signIn" ? "welcomeBack.accountSignInTitle" : "welcomeBack.accountTitle")}
    >
      <p className="text-muted-foreground">{t("onboarding.invited.lead")}</p>
      <OnboardingAccount mode={mode} onModeChange={setMode} returnTo={invitedWelcome} />
    </AppPage>
  );
}
