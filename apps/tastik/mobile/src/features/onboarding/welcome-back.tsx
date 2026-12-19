import {
  WelcomeBackFlow,
  type WelcomeBackAccountMode,
  type WelcomeBackWords,
} from "@quintal/import/mobile";
import { ScenePanel } from "@quintal/onboarding/mobile";
import { useSession } from "@tastik/client";
import { numbers } from "@tastik/i18n";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { LoadingWhile, Tally, useLanguage } from "../../ui/index.ts";
import { useTastikImport } from "../import/offer.ts";
import { importCounts } from "../import/screen.tsx";
import { useEntry } from "../paywall/entry-gate.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";

function WelcomeBackAccount({
  mode,
  onModeChange,
}: {
  mode: WelcomeBackAccountMode;
  onModeChange: (mode: WelcomeBackAccountMode) => void;
}) {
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

function TallyScene() {
  return (
    <ScenePanel>
      <View className="items-center">
        <Tally count={5} width={96} />
      </View>
    </ScenePanel>
  );
}

export function WelcomeBackScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { found } = useTastikImport({ enabled: false });
  const held = found?.kind === "ready" ? found.summary : null;
  const summary = held ? importCounts(t, numbers(locale), held) : [];
  const words: WelcomeBackWords = {
    title: t("welcomeBack.title"),
    lead: t("welcomeBack.lead"),
    proNote: t("welcomeBack.proNote"),
    noteHeading: t("welcomeBack.noteHeading"),
    noteParagraphs: [t("welcomeBack.noteOrigin"), t("welcomeBack.noteRebuild")],
    signature: t("welcomeBack.signature"),
    continue: t("welcomeBack.continue"),
    signIn: t("onboarding.signIn"),
    whatsNewTitle: t("welcomeBack.whatsNewTitle"),
    whatsNewLead: t("welcomeBack.whatsNewLead"),
    highlights: [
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
    ],
    createAccount: t("welcomeBack.createAccount"),
    accountTitle: t("welcomeBack.accountTitle"),
    accountSignInTitle: t("welcomeBack.accountSignInTitle"),
    accountLead: t("welcomeBack.accountLead"),
    back: t("onboarding.back"),
    position: (position, total) => t("onboarding.position", { position, total }),
  };

  return (
    <WelcomeBackFlow
      words={words}
      summary={summary}
      scene={<TallyScene />}
      Account={WelcomeBackAccount}
      onSignIn={() => router.navigate("/sign-in")}
    />
  );
}
