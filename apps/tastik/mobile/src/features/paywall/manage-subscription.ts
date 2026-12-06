import { useSubscription, useSubscriptionManagement } from "@tastik/client";
import { calendarDays } from "@tastik/i18n";
import { subscriptionStatusLine } from "@quintal/subscriptions/mobile";
import { Linking } from "react-native";
import { useLanguage } from "../../ui/index.ts";

export function useManageSubscription() {
  const { t, locale } = useLanguage();
  const subscription = useSubscription().data;
  const management = useSubscriptionManagement().data;
  const url = management?.url ?? null;
  const renewal = management?.renews
    ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
    : null;
  return {
    active: subscription?.active,
    status: subscriptionStatusLine({
      subscription,
      management,
      words: {
        renews: (date) => t("subscription.renews", { date }),
        ends: (date) => t("subscription.ends", { date }),
        forGood: t("subscription.forGood"),
        none: t("account.notSubscribed"),
      },
      writeDate: calendarDays(locale),
    }),
    label: t("subscription.manage"),
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}
