import { useRefreshSubscription, useSession } from "@capshug/client";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/mobile";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, useLanguage } from "../../ui/index.ts";
import { AccountHeader, PaywallScreen } from "../paywall/screen.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { onboardingCopy } from "./copy.ts";
import { DemoPack } from "./demo.tsx";
import { useSavedOnboarding } from "./device.ts";
import { firstRunFlow, type FirstRunFlow } from "./flow.ts";
import { RevealRoutine } from "./reveal.tsx";

function SavePlan({ choose }: AccountProps<FirstRunFlow>) {
  return <CreateAccountForm onStart={choose} />;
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
  if (saved === undefined) return <Loading label={t("app.title")} />;
  const signedIn = session.data != null;
  return (
    <>
      {signedIn ? <AccountHeader /> : null}
      <OnboardingFlow
        flow={firstRunFlow}
        copy={onboardingCopy(t)}
        Demo={DemoPack}
        Reveal={RevealRoutine}
        Account={SavePlan}
        Paywall={OnboardingPaywall}
        saved={saved}
        onSave={(journey) => void onboarding.save(journey)}
        accountReady={session.data?.account.emailVerified === true}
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
