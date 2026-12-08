import { useRefreshSubscription, useSession } from "@capshug/client";
import { doseVerb } from "@capshug/contracts";
import { useSignOuts } from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/mobile";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AccountHeader, PaywallScreen } from "../paywall/screen.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { onboardingCopy } from "./copy.ts";
import { useSavedOnboarding } from "./device.ts";
import { useFirstMedicineKept } from "./first-medicine.ts";
import { FirstRunProvider, useFirstRun } from "./first-run.tsx";
import { firstRunFlow, type FirstRunFlow } from "./flow.ts";
import { useShowing } from "./showing.ts";
import { AnswerOption, FirstRunForm, FirstRunReveal, firstRunScene, TakeNudge } from "./steps.tsx";

function SavePlan({ choose }: AccountProps<FirstRunFlow>) {
  const { t } = useLanguage();
  const session = useSession();
  const { ready } = useEntry();
  return (
    <LoadingWhile
      waiting={session.data?.account.emailVerified === true && !ready}
      label={t("app.title")}
    >
      <CreateAccountForm onStart={choose} />
    </LoadingWhile>
  );
}

function OnboardingPaywall({ complete }: PaywallProps<FirstRunFlow>) {
  return <PaywallScreen accountHeader={false} onSubscribed={complete} />;
}

function FirstRunJourney({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const refresh = useRefreshSubscription();
  const { ready } = useEntry();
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
      Paywall={OnboardingPaywall}
      saved={saved}
      onSave={(journey) => void onboarding.save(journey)}
      accountReady={ready}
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
  const session = useSession();
  const saved = useSavedOnboarding();
  const kept = useFirstMedicineKept();
  const { ready } = useEntry();
  const signOuts = useSignOuts(ready);
  const signedIn = session.data != null;
  const headerForAccountWhileSignedIn = <Stack.Screen options={{ headerShown: signedIn }} />;
  if (saved === undefined || kept === undefined) {
    return (
      <>
        {headerForAccountWhileSignedIn}
        <Loading label={t("app.title")} />
      </>
    );
  }
  return (
    <>
      {headerForAccountWhileSignedIn}
      {signedIn ? <AccountHeader /> : null}
      <FirstRunProvider key={signOuts} kept={kept}>
        <FirstRunJourney saved={saved} />
      </FirstRunProvider>
    </>
  );
}
