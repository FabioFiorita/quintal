import { OnboardingFlow, type PaywallProps } from "@quintal/onboarding/mobile";
import { onboardingCopy, tastikOnboarding, type TastikOnboarding } from "@tastik/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useReportOnce } from "../../ui/index.ts";
import { OnboardingDemo } from "./demo.tsx";
import { useFinishOnboarding } from "./device.ts";
import { StarterListPreview } from "./starter-list.tsx";

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const router = useRouter();
  const finish = useFinishOnboarding();

  return (
    <OnboardingFlow
      flow={tastikOnboarding}
      copy={onboardingCopy(t)}
      Demo={OnboardingDemo}
      Reveal={StarterListPreview}
      Paywall={OnToPaywall}
      onEvent={(event) => analytics.onboarding(event)}
      onComplete={() => finish.mutate(undefined, { onSettled: () => router.replace("/subscribe") })}
    />
  );
}
