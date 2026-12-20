import { useSubscription, useSubscriptionManagement } from "@capshug/client";
import { manageSubscription } from "@quintal/subscriptions/mobile";
import { localDate, writeDay } from "../../ui/dates.ts";
import { useLanguage } from "../../ui/index.ts";
import { useTrackingAccess } from "./gate.ts";

export function useManageSubscription() {
  const { t, locale } = useLanguage();
  const { imported } = useTrackingAccess();
  return manageSubscription({
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    translate: (key, values) => t(key, values),
    subscribe: t("paywall.subscribeOrRestore"),
    none: t(imported ? "paywall.basic" : "subscription.none"),
    writeDate: (instant) => writeDay(localDate(Date.parse(instant)), locale),
  });
}
