import { useTrackingAccess } from "./gate.ts";
import { useSubscription, useSubscriptionManagement } from "@capshug/client";
import { manageSubscription } from "@quintal/subscriptions/mobile";
import { localDate, writeDay } from "../../ui/dates.ts";
import { useLanguage } from "../../ui/index.ts";

export function useManageSubscription() {
  const { t, locale } = useLanguage();
  const { imported } = useTrackingAccess();
  return manageSubscription({
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    words: {
      section: t("account.subscription"),
      subscribe: t("paywall.subscribeOrRestore"),
      plans: { yearly: t("subscription.yearly"), monthly: t("subscription.monthly") },
      renews: (date) => t("subscription.renews", { date }),
      trialEnds: (date) => t("subscription.trialEnds", { date }),
      ends: (date) => t("subscription.ends", { date }),
      forGood: t("subscription.forGood"),
      none: t(imported ? "paywall.basic" : "subscription.none"),
      manage: t("subscription.manage"),
      cancelsWeb: t("deleteAccount.cancelsWeb"),
      keepsRenewing: t("deleteAccount.keepsRenewing"),
    },
    writeDate: (instant) => writeDay(localDate(Date.parse(instant)), locale),
  });
}
