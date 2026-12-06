import { useSubscription, useSubscriptionManagement } from "@capshug/client";
import { manageSubscription } from "@quintal/subscriptions/mobile";
import { localDate, writeDay } from "../../ui/dates.ts";
import { useLanguage } from "../../ui/index.ts";

export function useManageSubscription() {
  const { t, locale } = useLanguage();
  return manageSubscription({
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    words: {
      renews: (date) => t("subscription.renews", { date }),
      ends: (date) => t("subscription.ends", { date }),
      forGood: t("subscription.forGood"),
      none: t("subscription.none"),
      manage: t("subscription.manage"),
      cancelsWeb: t("deleteAccount.cancelsWeb"),
      keepsRenewing: t("deleteAccount.keepsRenewing"),
    },
    writeDate: (instant) => writeDay(localDate(Date.parse(instant)), locale),
  });
}
