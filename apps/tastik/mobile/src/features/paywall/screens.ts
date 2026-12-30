import { subscriptionScreens } from "@quintal/subscriptions/mobile";
import { tastik, usePaywallList } from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { TallyScene } from "../onboarding/tally-scene.tsx";

export const {
  PaywallScreen,
  SubscribeScreen,
  SubscriptionSection,
  useDeleteChoices,
  useProQuestion,
} = subscriptionScreens({
  product: tastik,
  ProScene: TallyScene,
  usePaywall: () => {
    const { t } = useLanguage();
    const { analytics, purchases, starterList } = useIntegrations();
    const list = usePaywallList(starterList, t("paywall.yourLists"));
    return { analytics, purchases, variables: list === undefined ? undefined : { list } };
  },
  usePlanWords: () => {
    const { t } = useLanguage();
    return { subscribe: t("paywall.subscribe"), none: t("account.notSubscribed") };
  },
});
