import {
  medicinesQueryOptions,
  purchasesUserId,
  subscriptionQueryOptions,
  useCapshugClient,
  useSession,
} from "@capshug/client";
import { useOldPurchase } from "@quintal/subscriptions/mobile";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "expo-router";
import { createContext, use, useState, type ReactNode } from "react";
import { entryDecision, firstAnswerPending, useLanguage } from "../../ui/index.ts";
import { firstRunFlow } from "../onboarding/flow.ts";
import { useSavedOnboarding } from "../onboarding/device.ts";
import { useMakeFirstMedicine } from "../onboarding/first-medicine.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { useCapshugImport } from "../import/offer.ts";
import { entry } from "./entry.ts";

type Entry = ReturnType<typeof entry>;

const FirstPlanBought = createContext<() => void>(() => {});
const KeptPurchaseSeen = createContext<() => Promise<void>>(async () => {});
const { KeepEntry, useEntry } = entryDecision<Entry>();
export { useEntry };

export function useNoteFirstPlanBought() {
  return use(FirstPlanBought);
}

export function useKeptPurchaseSeen() {
  return use(KeptPurchaseSeen);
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
  const verifiedAccount = ready ? account : undefined;
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const lapsed = subscription.data?.active === false;
  const medicines = useQuery({ ...medicinesQueryOptions(client), enabled: ready && lapsed });
  const saved = useSavedOnboarding();
  const oldMedicines = useCapshugImport({ enabled: ready });
  const oldDataOnPhone = oldMedicines.oldDataOnPhone === true;
  const { purchases, oldPurchase: oldPurchaseDevice } = useIntegrations();
  const session = useSession().data;
  const oldPurchase = useOldPurchase({
    account: verifiedAccount,
    user: ready && session ? purchasesUserId(session) : undefined,
    known: !oldMedicines.checking,
    returning: oldDataOnPhone,
    purchases,
    device: oldPurchaseDevice,
    subscription: subscriptionQueryOptions(client),
  });
  const returning = oldDataOnPhone || oldPurchase.returning;
  const onImport = usePathname() === "/import";
  const checking =
    saved === undefined ||
    oldMedicines.checking ||
    oldPurchase.checking ||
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
        returning,
        carriedOver: oldPurchase.carriedOver,
      });
  const subscribed = subscription.data?.active === true;
  const firstMedicine = useMakeFirstMedicine(verifiedAccount, subscribed);
  const opensAddMedicine = boughtBy !== undefined && boughtBy === account && subscribed;
  return (
    <KeepEntry decided={decided} hold={(last) => onImport && !last.imports} label={t("app.title")}>
      {(opens) => (
        <FirstPlanBought
          value={() => {
            if (opens.newcomer && firstMedicine == null) setBoughtBy(account);
          }}
        >
          <KeptPurchaseSeen value={oldPurchase.acknowledge}>
            {children({
              ...opens,
              opensAddMedicine,
              openedAddMedicine: () => setBoughtBy(undefined),
            })}
          </KeptPurchaseSeen>
        </FirstPlanBought>
      )}
    </KeepEntry>
  );
}
