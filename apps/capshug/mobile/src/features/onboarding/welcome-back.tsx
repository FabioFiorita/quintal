import { useSession } from "@capshug/client";
import {
  WelcomeBackFlow,
  type WelcomeBackAccountMode,
  type WelcomeBackWords,
} from "@quintal/import/mobile";
import { useRouter } from "expo-router";
import { LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useCapshugImport } from "../import/offer.ts";
import { importCounts } from "../import/screen.tsx";
import { useEntry } from "../paywall/entry-gate.tsx";
import { CreateAccountForm } from "../account/screens.tsx";
import { HeartScene } from "./scenes.tsx";

export function WelcomeBackScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { found } = useCapshugImport({ enabled: false });
  const waiting = found?.kind === "waiting";
  const held = found && found.kind !== "none" ? found.summary : null;
  const number = new Intl.NumberFormat(locale);
  const summary = held ? importCounts(t, (value) => number.format(value), held) : [];
  const words: WelcomeBackWords = {
    title: t("welcomeBack.title"),
    lead: waiting ? t("welcomeBack.leadWaiting") : t("welcomeBack.lead"),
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
    ],
    createAccount: t("welcomeBack.createAccount"),
    accountTitle: t("welcomeBack.accountTitle"),
    accountSignInTitle: t("welcomeBack.accountSignInTitle"),
    accountLead: waiting ? t("welcomeBack.accountLeadWaiting") : t("welcomeBack.accountLead"),
    back: t("onboarding.back"),
    position: (position, total) => t("onboarding.position", { position, total }),
  };

  return (
    <WelcomeBackFlow
      words={words}
      summary={summary}
      scene={<HeartScene />}
      Account={WelcomeBackAccount}
      onSignIn={() => router.navigate("/sign-in")}
    />
  );
}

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
