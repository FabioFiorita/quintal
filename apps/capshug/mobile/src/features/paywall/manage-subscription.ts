import { useSubscription, useSubscriptionManagement } from "@capshug/client";
import { subscriptionStatusLine } from "@quintal/subscriptions/mobile";
import { Linking } from "react-native";
import { localDate, writeDay } from "../../ui/dates.ts";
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
    status: subscriptionStatusLine({
      subscription,
      management,
      words: {
        renews: (date) => t("subscription.renews", { date }),
        ends: (date) => t("subscription.ends", { date }),
        forGood: t("subscription.forGood"),
        none: t("subscription.none"),
      },
      writeDate: (instant) => writeDay(localDate(Date.parse(instant)), locale),
    }),
    label: t("subscription.manage"),
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}
