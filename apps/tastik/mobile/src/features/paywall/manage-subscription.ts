import { useSubscription, useSubscriptionManagement } from "@tastik/client";
import { calendarDays } from "@tastik/i18n";
import { manageSubscription } from "@quintal/subscriptions/mobile";
import { useLanguage } from "../../ui/index.ts";

export function useManageSubscription() {
  const { t, locale } = useLanguage();
  return manageSubscription({
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    translate: (key, values) => t(key, values),
    subscribe: t("paywall.subscribe"),
    none: t("account.notSubscribed"),
    writeDate: calendarDays(locale),
  });
}
