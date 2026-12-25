import { useEntry } from "@quintal/phone";
import { capshug, useMedicines } from "@capshug/client";
import { subscriptionScreens } from "@quintal/subscriptions/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { localDate, writeDay } from "../../ui/dates.ts";
import { useLanguage } from "../../ui/index.ts";
import { useFirstMedicineKept } from "../onboarding/first-medicine.ts";
import { useNoteFirstPlanBought } from "./entry-gate.tsx";
import { useTrackingAccess } from "./gate.ts";

function usePaywallMedicine() {
  const { t } = useLanguage();
  const kept = useFirstMedicineKept();
  const medicines = useMedicines();
  if (kept) return kept.name;
  if (kept === undefined || medicines.isPending) return undefined;
  const active = medicines.data?.find(({ status, finished }) => status === "active" && !finished);
  return active?.name ?? t("paywall.yourMedicines");
}

export const { PaywallScreen, SubscribeScreen, SubscriptionSection, useDeleteChoices } =
  subscriptionScreens({
    product: capshug,
    useNeedsNoPaywall: () => useEntry().reads,
    usePaywall: () => {
      const { analytics, purchases } = useIntegrations();
      const medicine = usePaywallMedicine();
      return {
        analytics,
        purchases,
        variables: medicine === undefined ? undefined : { medicine },
        onPurchased: useNoteFirstPlanBought(),
      };
    },
    usePlanWords: () => {
      const { t, locale } = useLanguage();
      const { imported } = useTrackingAccess();
      return {
        subscribe: t("paywall.subscribeOrRestore"),
        none: t(imported ? "paywall.basic" : "subscription.none"),
        writeDate: (instant) => writeDay(localDate(Date.parse(instant)), locale),
      };
    },
  });
