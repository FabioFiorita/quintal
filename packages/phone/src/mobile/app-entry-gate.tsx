import { useKeptOnDevice } from "@quintal/api/client";
import { useAccountLanguage } from "@quintal/auth/mobile";
import { reachedAccount, type OnboardingFlow } from "@quintal/onboarding/contracts";
import { Loading } from "@quintal/ui/mobile";
import { createContext, use, type ReactNode } from "react";
import { appEntry, type AppEntry } from "./app-entry.ts";
import { useAppIntegrations } from "./app-integrations.tsx";
import type { PhoneAccount } from "./phone-root.tsx";

export interface AppEntryGateProps<Opens = AppEntry> {
  account: PhoneAccount | undefined;
  children: (opens: Opens) => ReactNode;
}

export const AppEntryContext = createContext<AppEntry | undefined>(undefined);

export function useAppEntry() {
  const opens = use(AppEntryContext);
  if (!opens) throw new Error("useAppEntry reads the decision of the entry gate above it.");
  return opens;
}

export function useSavedOnboarding() {
  return useKeptOnDevice(useAppIntegrations().onboarding);
}

export function AppEntryGate({
  account,
  flow,
  children,
}: AppEntryGateProps & { flow: OnboardingFlow }) {
  const { t } = useAccountLanguage();
  const saved = useSavedOnboarding();
  if (saved === undefined) return <Loading label={t("app.title")} />;
  const opens = appEntry({
    signedIn: account !== undefined,
    verified: account?.emailVerified === true,
    reachedAccount: reachedAccount(flow, saved),
  });
  return <AppEntryContext value={opens}>{children(opens)}</AppEntryContext>;
}
