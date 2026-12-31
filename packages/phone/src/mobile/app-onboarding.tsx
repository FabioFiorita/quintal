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
import { useAppEntry } from "./app-entry-gate.tsx";
import { useAppIntegrations } from "./app-integrations.tsx";

export interface AppSteps {
  readonly CreateAccountForm: ComponentType<{
    mode: AccountProps<Flow>["mode"];
    onModeChange: AccountProps<Flow>["onModeChange"];
    onStart: AccountProps<Flow>["choose"];
  }>;
  readonly VerifyEmailScreen: ComponentType<ConfirmProps>;
  readonly PaywallScreen?: ComponentType<{ accountHeader: false; onSubscribed: () => void }>;
  readonly settings?: ReactNode;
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

export function appOnboarding({
  CreateAccountForm,
  VerifyEmailScreen,
  PaywallScreen,
  settings: usualSettings,
}: AppSteps) {
  function Account({ choose, mode, onModeChange }: AccountProps<Flow>) {
    return <CreateAccountForm onStart={choose} mode={mode} onModeChange={onModeChange} />;
  }

  function Paywall({ complete }: PaywallProps<Flow>) {
    return PaywallScreen ? <PaywallScreen accountHeader={false} onSubscribed={complete} /> : null;
  }

  return function AppOnboarding<const Of extends Flow>({
    settings = usualSettings,
    ...props
  }: { flow: Of; settings?: ReactNode } & Omit<OnboardingFlowProps<Of>, DoneHere | "settings">) {
    const { analytics, onboarding } = useAppIntegrations();
    const router = useRouter();
    const { ready, signsIn } = useAppEntry();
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
