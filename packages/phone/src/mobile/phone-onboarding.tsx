import { AccountButton } from "@quintal/auth/mobile";
import type { OnboardingFlow as Flow } from "@quintal/onboarding/contracts";
import {
  OnboardingFlow,
  type AccountProps,
  type ConfirmProps,
  type OnboardingFlowProps,
  type PaywallProps,
} from "@quintal/onboarding/mobile";
import { useRouter } from "expo-router";
import type { ComponentType, ReactNode } from "react";
import { useEntry } from "./entry-gate.tsx";
import { useSharedIntegrations } from "./integrations.tsx";

interface PhoneSteps {
  readonly CreateAccountForm: ComponentType<{
    mode: AccountProps<Flow>["mode"];
    onModeChange: AccountProps<Flow>["onModeChange"];
    onStart: AccountProps<Flow>["choose"];
  }>;
  readonly VerifyEmailScreen: ComponentType<ConfirmProps>;
  readonly PaywallScreen: ComponentType<{ accountHeader: false; onSubscribed: () => void }>;
}

type DoneHere =
  | "Account"
  | "Confirm"
  | "Paywall"
  | "accountReady"
  | "confirming"
  | "onComplete"
  | "onEvent"
  | "onSave"
  | "onSignIn";

export function phoneOnboarding({
  CreateAccountForm,
  VerifyEmailScreen,
  PaywallScreen,
}: PhoneSteps) {
  function Account({ choose, mode, onModeChange }: AccountProps<Flow>) {
    return <CreateAccountForm onStart={choose} mode={mode} onModeChange={onModeChange} />;
  }

  function Paywall({ complete }: PaywallProps<Flow>) {
    return <PaywallScreen accountHeader={false} onSubscribed={complete} />;
  }

  return function PhoneOnboarding<const Of extends Flow>({
    settings = <AccountButton />,
    ...props
  }: { flow: Of; settings?: ReactNode } & Omit<OnboardingFlowProps<Of>, DoneHere | "settings">) {
    const { analytics, onboarding } = useSharedIntegrations();
    const router = useRouter();
    const { ready, signsIn } = useEntry();
    return (
      <OnboardingFlow
        {...props}
        settings={settings}
        Account={Account}
        Confirm={VerifyEmailScreen}
        confirming={!signsIn && !ready}
        Paywall={Paywall}
        accountReady={ready}
        onSave={(journey) => void onboarding.save(journey)}
        onSignIn={() => router.navigate("/sign-in")}
        onEvent={({ event, properties }) => analytics.record(event, properties)}
        onComplete={() => void onboarding.forget()}
      />
    );
  };
}
