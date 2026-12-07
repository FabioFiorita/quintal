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
import { useEntry } from "../paywall/entry-gate.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { OnboardingDemo } from "./demo.tsx";
import { useSavedOnboarding } from "./device.ts";
import { StarterListPreview } from "./starter-list.tsx";

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

function SaveList({ choose }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const session = useSession();
  const { ready } = useEntry();
  if (session.data?.account.emailVerified === true && !ready) {
    return <Loading label={t("app.title")} />;
  }
  return <CreateAccountForm onStart={choose} />;
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const { ready } = useEntry();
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
      accountReady={ready}
      onSignIn={() => router.navigate("/sign-in")}
      onEvent={(event) => analytics.onboarding(event)}
      onComplete={() => {
        void onboarding.forget();
        router.replace("/subscribe");
      }}
    />
  );
}
