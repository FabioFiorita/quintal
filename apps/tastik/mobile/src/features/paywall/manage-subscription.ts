import { useSubscription, useSubscriptionManagement } from "@tastik/client";
import { calendarDays } from "@tastik/i18n";
import { manageSubscription } from "@quintal/subscriptions/mobile";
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
      none: t("account.notSubscribed"),
      manage: t("subscription.manage"),
      cancelsWeb: t("deleteAccount.cancelsWeb"),
      keepsRenewing: t("deleteAccount.keepsRenewing"),
    },
    writeDate: calendarDays(locale),
  });
}
