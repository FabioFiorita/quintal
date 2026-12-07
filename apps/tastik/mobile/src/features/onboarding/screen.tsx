import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/mobile";
import {
  onboardingCopy,
  tastikOnboarding,
  useSession,
  type TastikOnboarding,
} from "@tastik/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, useLanguage, useReportOnce } from "../../ui/index.ts";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { OnboardingDemo } from "./demo.tsx";
import { useSavedOnboarding } from "./device.ts";
import { StarterListPreview } from "./starter-list.tsx";

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

function SaveList({ choose }: AccountProps<TastikOnboarding>) {
  return <CreateAccountForm onStart={choose} />;
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const session = useSession();
  const saved = useSavedOnboarding();
  if (saved === undefined) return <Loading label={t("app.title")} />;

  return (
    <OnboardingFlow
      flow={tastikOnboarding}
      copy={onboardingCopy(t)}
      Demo={OnboardingDemo}
      Reveal={StarterListPreview}
      Account={SaveList}
      Paywall={OnToPaywall}
      saved={saved}
      onSave={(journey) => void onboarding.save(journey)}
      accountReady={session.data?.account.emailVerified === true}
      onSignIn={() => router.navigate("/sign-in")}
      onEvent={(event) => analytics.onboarding(event)}
      onComplete={() => {
        void onboarding.forget();
        router.replace("/subscribe");
      }}
    />
  );
}
