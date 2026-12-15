import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  OnboardingFlow,
  type AccountProps,
  type ConfirmProps,
  type PaywallProps,
} from "@quintal/onboarding/mobile";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useRefreshSubscription,
  useSession,
  useTriedLists,
  type TastikOnboarding,
} from "@tastik/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AccountButton } from "../account/button.tsx";
import { PaywallScreen } from "../paywall/screen.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { VerifyEmailScreen } from "../verify-email/screen.tsx";
import { useSavedOnboarding } from "./device.ts";
import { onboardingScene } from "./scenes.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryNudge } from "./try-list.tsx";
import { WelcomeBackScreen } from "./welcome-back.tsx";

function OnboardingPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  return <PaywallScreen accountHeader={false} onSubscribed={complete} />;
}

function ConfirmEmail({ progress }: ConfirmProps) {
  return <VerifyEmailScreen progress={progress} />;
}

function SaveList({ choose, mode, onModeChange }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const session = useSession();
  const { ready } = useEntry();
  return (
    <LoadingWhile
      waiting={session.data?.account.emailVerified === true && !ready}
      label={t("app.title")}
    >
      <CreateAccountForm onStart={choose} mode={mode} onModeChange={onModeChange} />
    </LoadingWhile>
  );
}

function FirstRun({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const { ready, signsIn } = useEntry();
  const refresh = useRefreshSubscription();
  const tried = useTriedLists();

  return (
    <OnboardingFlow
      flow={tastikOnboarding}
      copy={onboardingCopy(t)}
      scene={onboardingScene}
      OptionMark={AnswerMark}
      Demo={TryNudge}
      stepDone={(step, answers) => step !== "demo" || tried(firstListName(answers))}
      Reveal={StarterListEditor}
      Account={SaveList}
      Confirm={ConfirmEmail}
      confirming={!signsIn && !ready}
      Paywall={OnboardingPaywall}
      saved={saved}
      onSave={(journey) => void onboarding.save(journey)}
      accountReady={ready}
      settings={<AccountButton />}
      onSignIn={() => router.navigate("/sign-in")}
      onEvent={(event) => analytics.onboarding(event)}
      onComplete={() => {
        const forget = () => onboarding.forget();
        void refresh.mutateAsync().then(forget, forget);
      }}
    />
  );
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const saved = useSavedOnboarding();
  const { welcomesBack } = useEntry();
  if (welcomesBack) return <WelcomeBackScreen />;
  if (saved === undefined) return <Loading label={t("app.title")} />;
  return (
    <TryListProvider>
      <FirstRun saved={saved} />
    </TryListProvider>
  );
}
