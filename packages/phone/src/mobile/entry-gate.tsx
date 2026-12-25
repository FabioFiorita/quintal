import { useKeptOnDevice } from "@quintal/api/client";
import { useAccountLanguage } from "@quintal/auth/mobile";
import { reachedAccount, type OnboardingFlow } from "@quintal/onboarding/contracts";
import { Loading } from "@quintal/ui/mobile";
import { usePathname } from "expo-router";
import { createContext, use, useState, type ReactNode } from "react";
import { entry, type Entry } from "./entry.ts";
import { useSharedIntegrations } from "./integrations.tsx";

export interface PhoneAccount {
  readonly id: string;
  readonly emailVerified: boolean;
}

export interface EntryGateProps<Opens = Entry> {
  account: PhoneAccount | undefined;
  children: (opens: Opens) => ReactNode;
}

interface OldData {
  readonly checking: boolean;
  readonly offer: { readonly opens: string | null };
  readonly oldDataOnPhone: boolean | undefined;
  readonly seen: boolean;
}

const EntryContext = createContext<Entry | undefined>(undefined);

export function useEntry() {
  const opens = use(EntryContext);
  if (!opens) throw new Error("useEntry reads the decision of the entry gate above it.");
  return opens;
}

export function useSavedOnboarding() {
  return useKeptOnDevice(useSharedIntegrations().onboarding);
}

function changed(decided: Entry, last: Entry | undefined) {
  const keys = Object.keys(decided) as (keyof Entry)[];
  return last === undefined || keys.some((key) => decided[key] !== last[key]);
}

export function EntryGate({
  account,
  flow,
  saved,
  oldData,
  newcomer,
  returningSkipsWelcome = false,
  children,
}: EntryGateProps & {
  flow: OnboardingFlow;
  saved: ReturnType<typeof useSavedOnboarding>;
  oldData: OldData;
  newcomer: boolean | undefined;
  returningSkipsWelcome?: boolean;
}) {
  const { t } = useAccountLanguage();
  const onImport = usePathname() === "/import";
  const verified = account?.emailVerified === true;
  const checking = saved === undefined || oldData.checking || (verified && newcomer === undefined);
  const decided = checking
    ? undefined
    : entry({
        signedIn: account !== undefined,
        verified,
        reachedAccount: reachedAccount(flow, saved),
        importing: oldData.offer.opens !== null,
        returning: oldData.oldDataOnPhone === true || oldData.seen,
        newcomer: newcomer === true,
        returningSkipsWelcome,
      });
  const [last, setLast] = useState(decided);
  const held = last !== undefined && onImport && !last.imports;
  if (!held && decided !== undefined && changed(decided, last)) setLast(decided);
  const opens = held ? last : (decided ?? last);
  if (!opens) return <Loading label={t("app.title")} />;
  return <EntryContext value={opens}>{children(opens)}</EntryContext>;
}
