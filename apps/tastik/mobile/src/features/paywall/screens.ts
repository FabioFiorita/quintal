import { dayMonthAndYear } from "@quintal/i18n/days";
import { subscriptionScreens } from "@quintal/subscriptions/mobile";
import { tastik, usePaywallList } from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const { PaywallScreen, SubscribeScreen, SubscriptionSection, useDeleteChoices } =
  subscriptionScreens({
    product: tastik,
    usePaywall: () => {
      const { t } = useLanguage();
      const { analytics, purchases, starterList } = useIntegrations();
      const list = usePaywallList(starterList, t("paywall.yourLists"));
      return { analytics, purchases, variables: list === undefined ? undefined : { list } };
    },
    usePlanWords: () => {
      const { t, locale } = useLanguage();
      return {
        subscribe: t("paywall.subscribe"),
        none: t("account.notSubscribed"),
        writeDate: (instant) => dayMonthAndYear(locale, instant),
      };
    },
  });
