import { firstRunFlow } from "@capshug/client";
import {
  EntryGate as PhoneEntryGate,
  useSavedOnboarding,
  type Entry,
  type EntryGateProps,
} from "@quintal/phone";
import { createContext, use, useState } from "react";
import { ErrorState, useLanguage } from "../../ui/index.ts";
import { useCapshugImport } from "../import/screens.ts";
import { useMakeFirstMedicine } from "../onboarding/first-medicine.ts";
import { useAccessQueries } from "./gate.ts";

const FirstPlanBought = createContext<() => void>(() => {});

export function useNoteFirstPlanBought() {
  return use(FirstPlanBought);
}

export function EntryGate({
  account,
  children,
}: EntryGateProps<Entry & { opensAddMedicine: boolean; openedAddMedicine: () => void }>) {
  const [boughtBy, setBoughtBy] = useState<string>();
  if (!account && boughtBy !== undefined) setBoughtBy(undefined);
  const { t } = useLanguage();
  const ready = account?.emailVerified === true;
  const access = useAccessQueries(ready);
  const saved = useSavedOnboarding();
  const oldMedicines = useCapshugImport({ enabled: ready });
  const settled = !oldMedicines.checking && oldMedicines.offer.opens === null;
  const newcomer = access.lapsed && !access.imported && access.medicines?.length === 0;
  const subscribed = access.subscription?.active === true;
  const firstMedicine = useMakeFirstMedicine(ready ? account.id : undefined, subscribed);
  const opensAddMedicine = boughtBy !== undefined && boughtBy === account?.id && subscribed;
  if (settled && newcomer && access.retry) {
    return <ErrorState title={t("subscription.checkFailed")} onRetry={access.retry} />;
  }
  return (
    <PhoneEntryGate
      account={account}
      flow={firstRunFlow}
      saved={saved}
      oldData={oldMedicines}
      newcomer={access.checking ? undefined : newcomer}
      returningSkipsWelcome
    >
      {(opens) => (
        <FirstPlanBought
          value={() => {
            if (opens.newcomer && firstMedicine == null) setBoughtBy(account?.id);
          }}
        >
          {children({
            ...opens,
            opensAddMedicine,
            openedAddMedicine: () => setBoughtBy(undefined),
          })}
        </FirstPlanBought>
      )}
    </PhoneEntryGate>
  );
}
