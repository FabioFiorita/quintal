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
      section: t("account.subscription"),
      subscribe: t("paywall.subscribe"),
      plans: { yearly: t("subscription.yearly"), monthly: t("subscription.monthly") },
      renews: (date) => t("subscription.renews", { date }),
      trialEnds: (date) => t("subscription.trialEnds", { date }),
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
