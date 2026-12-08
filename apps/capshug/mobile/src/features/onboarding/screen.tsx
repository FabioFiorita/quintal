import { useRefreshSubscription, useSession } from "@capshug/client";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/mobile";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { CapsuleHeart, Loading, LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AccountHeader, PaywallScreen } from "../paywall/screen.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { onboardingCopy } from "./copy.ts";
import { DemoPack } from "./demo.tsx";
import { useSavedOnboarding } from "./device.ts";
import { firstRunFlow, type FirstRunFlow } from "./flow.ts";
import { RevealRoutine } from "./reveal.tsx";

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

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const session = useSession();
  const saved = useSavedOnboarding();
  const refresh = useRefreshSubscription();
  const { ready } = useEntry();
  const signedIn = session.data != null;
  const headerForAccountWhileSignedIn = <Stack.Screen options={{ headerShown: signedIn }} />;
  if (saved === undefined) {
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
      <OnboardingFlow
        flow={firstRunFlow}
        copy={onboardingCopy(t)}
        Promise={CapsuleHeart}
        Demo={DemoPack}
        Reveal={RevealRoutine}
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
    </>
  );
}
