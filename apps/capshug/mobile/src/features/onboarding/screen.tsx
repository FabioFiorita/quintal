import { OnboardingFlow, type PaywallProps } from "@quintal/onboarding/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { AccountHeader, PaywallScreen } from "../paywall/screen.tsx";
import { onboardingCopy } from "./copy.ts";
import { DemoPack } from "./demo.tsx";
import { firstRunFlow, reachesPaywall, type FirstRunFlow } from "./flow.ts";
import { RevealRoutine } from "./reveal.tsx";

function OnboardingPaywall({ complete }: PaywallProps<FirstRunFlow>) {
  return <PaywallScreen accountHeader={false} onSubscribed={complete} />;
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics, firstRun } = useIntegrations();
  return (
    <>
      <AccountHeader />
      <OnboardingFlow
        flow={firstRunFlow}
        copy={onboardingCopy(t)}
        Demo={DemoPack}
        Reveal={RevealRoutine}
        Paywall={OnboardingPaywall}
        onEvent={(event) => {
          analytics.onboarding(event);
          if (reachesPaywall(event)) void firstRun.markOnboarded();
        }}
        onComplete={() => undefined}
      />
    </>
  );
}
