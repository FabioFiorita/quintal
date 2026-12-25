import type { accountHooks } from "@quintal/auth/client";
import {
  InfoRow,
  LinkRow,
  Rows,
  useCloseWhenSubscribed,
  useFirstInStack,
} from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import type { subscriptionHooks } from "../client/hooks.ts";
import { useSubscriptionLanguage } from "./language.ts";
import { manageSubscription, type PlanWords } from "./manage-subscription.ts";
import { StorePaywall, type StorePaywallProps } from "./store-paywall.tsx";

export interface SubscriptionScreensOptions {
  product: Pick<ReturnType<typeof accountHooks>, "useSession"> &
    Pick<
      ReturnType<typeof subscriptionHooks>,
      "useSubscription" | "useSubscriptionManagement" | "useRefreshSubscription"
    > & { readonly prefix: string };
  usePaywall: () => Pick<
    StorePaywallProps,
    "analytics" | "purchases" | "variables" | "onPurchased"
  >;
  usePlanWords: () => PlanWords;
  useNeedsNoPaywall?: () => boolean;
}

export function subscriptionScreens({
  product,
  usePaywall,
  usePlanWords,
  useNeedsNoPaywall = () => false,
}: SubscriptionScreensOptions) {
  function useManagedSubscription() {
    const { t } = useSubscriptionLanguage();
    return manageSubscription({
      subscription: product.useSubscription().data,
      management: product.useSubscriptionManagement().data,
      t,
      ...usePlanWords(),
    });
  }

  function useDeleteChoices() {
    const { t } = useSubscriptionLanguage();
    const { renewal, offerBeforeDeleting, open } = useManagedSubscription();
    return {
      deleteNotice: renewal,
      deleteAlternative:
        offerBeforeDeleting && open
          ? { label: t("subscription.manage"), onPress: open }
          : undefined,
    };
  }

  function SectionView() {
    const { t } = useSubscriptionLanguage();
    const router = useRouter();
    const { subscribe } = usePlanWords();
    const { active, plan, status, open } = useManagedSubscription();
    if (active === undefined) return null;
    if (active && !status && !open) return null;
    return (
      <Rows title={t("account.subscription")}>
        {active ? null : (
          <LinkRow
            label={subscribe}
            detail={status}
            onPress={() => router.navigate("/subscribe")}
          />
        )}
        {active && status ? <InfoRow label={plan ?? status} detail={plan ? status : null} /> : null}
        {active && open ? <LinkRow label={t("subscription.manage")} onPress={open} /> : null}
      </Rows>
    );
  }

  function PaywallView(props: Pick<StorePaywallProps, "accountHeader" | "onSubscribed">) {
    return (
      <StorePaywall
        prefix={product.prefix}
        session={product.useSession().data}
        check={product.useRefreshSubscription()}
        {...usePaywall()}
        {...props}
      />
    );
  }

  function SubscribeView() {
    const subscribed = product.useSubscription().data?.active === true;
    const first = useFirstInStack();
    const needsNoPaywall = useNeedsNoPaywall();
    useCloseWhenSubscribed(subscribed || (first && needsNoPaywall), "account");
    return <PaywallView />;
  }

  return {
    PaywallScreen: PaywallView,
    SubscribeScreen: SubscribeView,
    SubscriptionSection: SectionView,
    useDeleteChoices,
  };
}
