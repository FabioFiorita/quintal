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
  useTriedLists,
  type TastikOnboarding,
} from "@tastik/client";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AccountButton } from "../account/button.tsx";
import { PaywallScreen } from "../paywall/screen.tsx";
import { OnboardingAccount } from "./account.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { VerifyEmailScreen } from "../verify-email/screen.tsx";
import { useSavedOnboarding } from "./device.ts";
import { InvitedScreen } from "./invited.tsx";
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
  return <OnboardingAccount onStart={choose} mode={mode} onModeChange={onModeChange} />;
}

export function FirstRun({
  saved,
  settings,
  leftOut = [],
}: {
  saved: SavedJourney | null;
  settings: ReactNode;
  leftOut?: readonly TastikOnboarding["steps"][number]["id"][];
}) {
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
      settings={settings}
      leftOut={leftOut}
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
  const { signsIn, welcomesBack } = useEntry();
  const { invited } = useLocalSearchParams<{ invited?: string }>();
  if (signsIn && invited) return <InvitedScreen />;
  if (welcomesBack) return <WelcomeBackScreen />;
  if (saved === undefined) return <Loading label={t("app.title")} />;
  return (
    <TryListProvider>
      <FirstRun saved={saved} settings={<AccountButton />} />
    </TryListProvider>
  );
}
