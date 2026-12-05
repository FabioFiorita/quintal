import { useSubscription, useSubscriptionManagement } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import type { Subscription, SubscriptionManagement } from "@quintal/subscriptions/contracts";
import { Linking } from "react-native";
import { localDate, writeDay } from "../../ui/dates.ts";
import { useLanguage } from "../../ui/index.ts";

function statusLine(
  t: Translate,
  locale: string,
  subscription: Subscription | undefined,
  management: SubscriptionManagement | undefined,
) {
  if (!subscription) return null;
  if (!subscription.active) return t("subscription.none");
  if (subscription.expiresAt === null) return t("subscription.forGood");
  if (!management) return null;
  const date = writeDay(localDate(Date.parse(subscription.expiresAt)), locale);
  return management.renews ? t("subscription.renews", { date }) : t("subscription.ends", { date });
}

export function useManageSubscription() {
  const { t, locale } = useLanguage();
  const subscription = useSubscription().data;
  const management = useSubscriptionManagement().data;
  const url = management?.url ?? null;
  const renewal = management?.renews
    ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
    : null;
  return {
    status: statusLine(t, locale, subscription, management),
    label: t("subscription.manage"),
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}
