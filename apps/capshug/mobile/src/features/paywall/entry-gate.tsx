import { medicinesQueryOptions, subscriptionQueryOptions, useCapshugClient } from "@capshug/client";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "expo-router";
import { createContext, use, useState, type ReactNode } from "react";
import { entryDecision, firstAnswerPending, useLanguage } from "../../ui/index.ts";
import { firstRunFlow } from "../onboarding/flow.ts";
import { useSavedOnboarding } from "../onboarding/device.ts";
import { useMakeFirstMedicine } from "../onboarding/first-medicine.ts";
import { useCapshugImport } from "../import/offer.ts";
import { entry } from "./entry.ts";

type Entry = ReturnType<typeof entry>;

const FirstPlanBought = createContext<() => void>(() => {});
const { KeepEntry, useEntry } = entryDecision<Entry>();
export { useEntry };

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
  const oldMedicines = useCapshugImport({ enabled: ready });
  const onImport = usePathname() === "/import";
  const checking =
    saved === undefined ||
    oldMedicines.checking ||
    firstAnswerPending(lapsed ? medicines : subscription);
  const decided = checking
    ? undefined
    : entry({
        signedIn,
        verified,
        subscription: subscription.data,
        medicineCount: medicines.data?.length,
        reachedAccount: reachedAccount(firstRunFlow, saved ?? null),
        importing: oldMedicines.offer.opens !== null,
      });
  const subscribed = subscription.data?.active === true;
  const firstMedicine = useMakeFirstMedicine(ready ? account : undefined, subscribed);
  const opensAddMedicine = boughtBy !== undefined && boughtBy === account && subscribed;
  return (
    <KeepEntry decided={decided} hold={(last) => onImport && !last.imports} label={t("app.title")}>
      {(opens) => (
        <FirstPlanBought
          value={() => {
            if (opens.newcomer && firstMedicine == null) setBoughtBy(account);
          }}
        >
          {children({
            ...opens,
            opensAddMedicine,
            openedAddMedicine: () => setBoughtBy(undefined),
          })}
        </FirstPlanBought>
      )}
    </KeepEntry>
  );
}
