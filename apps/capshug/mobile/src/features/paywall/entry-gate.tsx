import { medicinesQueryOptions, subscriptionQueryOptions, useCapshugClient } from "@capshug/client";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { createContext, use, useState, type ReactNode } from "react";
import { Loading, useLanguage, useLastDecision } from "../../ui/index.ts";
import { firstRunFlow } from "../onboarding/flow.ts";
import { useSavedOnboarding } from "../onboarding/device.ts";
import { entry } from "./entry.ts";

function firstAnswerPending({ isPending, fetchStatus, isFetched }: UseQueryResult) {
  return isPending && fetchStatus === "fetching" && !isFetched;
}

type Entry = ReturnType<typeof entry>;

const FirstPlanBought = createContext<() => void>(() => {});
const DecidedEntry = createContext<Entry | undefined>(undefined);

export function useEntry() {
  const decided = use(DecidedEntry);
  if (!decided) throw new Error("useEntry reads the decision of an EntryGate above it.");
  return decided;
}

export function useNoteFirstPlanBought() {
  return use(FirstPlanBought);
}

export function EntryGate({
  account,
  verified,
  children,
}: {
  account: string | undefined;
  verified: boolean;
  children: (
    opens: Entry & {
      opensAddMedicine: boolean;
      openedAddMedicine: () => void;
    },
  ) => ReactNode;
}) {
  const signedIn = account !== undefined;
  const [boughtBy, setBoughtBy] = useState<string>();
  if (!signedIn && boughtBy !== undefined) setBoughtBy(undefined);
  const { t } = useLanguage();
  const client = useCapshugClient();
  const ready = signedIn && verified;
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const lapsed = subscription.data?.active === false;
  const medicines = useQuery({ ...medicinesQueryOptions(client), enabled: ready && lapsed });
  const saved = useSavedOnboarding();
  const checking = saved === undefined || firstAnswerPending(lapsed ? medicines : subscription);
  const opens = useLastDecision(
    checking
      ? undefined
      : entry({
          signedIn,
          verified,
          subscription: subscription.data,
          medicineCount: medicines.data?.length,
          reachedAccount: reachedAccount(firstRunFlow, saved ?? null),
        }),
  );
  if (!opens) return <Loading label={t("app.title")} />;
  const noteFirstPlanBought = () => {
    if (opens.newcomer) setBoughtBy(account);
  };
  const opensAddMedicine =
    boughtBy !== undefined && boughtBy === account && subscription.data?.active === true;
  return (
    <DecidedEntry value={opens}>
      <FirstPlanBought value={noteFirstPlanBought}>
        {children({ ...opens, opensAddMedicine, openedAddMedicine: () => setBoughtBy(undefined) })}
      </FirstPlanBought>
    </DecidedEntry>
  );
}
