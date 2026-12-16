import { useAccessQueries } from "./gate.ts";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { usePathname } from "expo-router";
import { createContext, use, useState, type ReactNode } from "react";
import { entryDecision, ErrorState, useLanguage } from "../../ui/index.ts";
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
  const ready = signedIn && verified;
  const verifiedAccount = ready ? account : undefined;
  const access = useAccessQueries(ready);
  const saved = useSavedOnboarding();
  const oldMedicines = useCapshugImport({ enabled: ready });
  const onImport = usePathname() === "/import";
  const checking = saved === undefined || oldMedicines.checking || access.checking;
  const decided = checking
    ? undefined
    : entry({
        signedIn,
        verified,
        subscription: access.subscription,
        imported: access.imported,
        medicineCount: access.medicines?.length,
        reachedAccount: reachedAccount(firstRunFlow, saved ?? null),
        importing: oldMedicines.offer.opens !== null,
        returning: oldMedicines.oldDataOnPhone === true || oldMedicines.seen,
      });
  const subscribed = access.subscription?.active === true;
  const firstMedicine = useMakeFirstMedicine(verifiedAccount, subscribed);
  const opensAddMedicine = boughtBy !== undefined && boughtBy === account && subscribed;
  if (decided?.newcomer && access.retry) {
    return (
      <ErrorState
        title={t("subscription.checkFailed")}
        retryLabel={t("app.retry")}
        onRetry={access.retry}
      />
    );
  }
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
