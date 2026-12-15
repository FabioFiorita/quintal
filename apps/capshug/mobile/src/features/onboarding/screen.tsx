import { useRefreshSubscription, useSession } from "@capshug/client";
import { doseVerb } from "@capshug/contracts";
import { useSignOuts } from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  OnboardingFlow,
  type AccountProps,
  type ConfirmProps,
  type PaywallProps,
} from "@quintal/onboarding/mobile";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AccountButton } from "../account/tab-header.tsx";
import { PaywallScreen } from "../paywall/screen.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { VerifyEmailScreen } from "../verify-email/screen.tsx";
import { onboardingCopy } from "./copy.ts";
import { useSavedOnboarding } from "./device.ts";
import { useFirstMedicineKept } from "./first-medicine.ts";
import { FirstRunProvider, useFirstRun } from "./first-run.tsx";
import { firstRunFlow, type FirstRunFlow } from "./flow.ts";
import { useShowing } from "./showing.ts";
import { AnswerOption, FirstRunForm, FirstRunReveal, firstRunScene, TakeNudge } from "./steps.tsx";
import { WelcomeBackScreen } from "./welcome-back.tsx";

function SavePlan({ choose, mode, onModeChange }: AccountProps<FirstRunFlow>) {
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

function ConfirmEmail({ progress }: ConfirmProps) {
  return <VerifyEmailScreen progress={progress} />;
}

function OnboardingPaywall({ complete }: PaywallProps<FirstRunFlow>) {
  return <PaywallScreen accountHeader={false} onSubscribed={complete} />;
}

function FirstRunJourney({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const refresh = useRefreshSubscription();
  const { ready, signsIn } = useEntry();
  const run = useFirstRun();
  const showing = useShowing();
  const copy = onboardingCopy(t, {
    repetition: showing.repetition,
    time: showing.next ? showing.writeTime(showing.next) : null,
    manyTimes: showing.repetition === "every_few_hours" || showing.times.length > 1,
    taken: run.taken,
    counted: showing.stock !== null,
    verb: doseVerb(run.draft.form),
    unit: run.draft.unit,
  });
  return (
    <OnboardingFlow
      flow={firstRunFlow}
      copy={copy}
      scene={firstRunScene}
      OptionMark={AnswerOption}
      Form={FirstRunForm}
      stepDone={run.done}
      leftOut={showing.repetition === "when_needed" ? ["times"] : []}
      Demo={TakeNudge}
      Reveal={FirstRunReveal}
      Account={SavePlan}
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
  const kept = useFirstMedicineKept();
  const { ready, welcomesBack } = useEntry();
  const signOuts = useSignOuts(ready);
  if (welcomesBack) return <WelcomeBackScreen />;
  if (saved === undefined || kept === undefined) return <Loading label={t("app.title")} />;
  return (
    <FirstRunProvider key={signOuts} kept={kept}>
      <FirstRunJourney saved={saved} />
    </FirstRunProvider>
  );
}
