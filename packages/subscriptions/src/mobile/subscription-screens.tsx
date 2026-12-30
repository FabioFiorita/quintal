import type { accountHooks } from "@quintal/auth/client";
import {
  InfoRow,
  LinkRow,
  Rows,
  useCloseWhenSubscribed,
  useFirstInStack,
} from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import type { ComponentType } from "react";
import { Linking } from "react-native";
import type { subscriptionHooks } from "../client/hooks.ts";
import { renewalAfterDeleting, subscriptionSummary } from "../client/summary.ts";
import { useSubscriptionLanguage } from "./language.ts";
import { ProQuestion } from "./pro-question.tsx";
import { StorePaywall, type StorePaywallProps } from "./store-paywall.tsx";

interface PlanWords {
  subscribe: string;
  none: string;
}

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
  ProScene: ComponentType;
}

export function subscriptionScreens({
  product,
  usePaywall,
  usePlanWords,
  useNeedsNoPaywall = () => false,
  ProScene,
}: SubscriptionScreensOptions) {
  function useDeleteChoices() {
    const { t } = useSubscriptionLanguage();
    const renewal = renewalAfterDeleting(t, product.useSubscriptionManagement().data);
    const url = renewal?.manageUrl;
    return {
      deleteNotice: renewal?.warning,
      deleteAlternative: url
        ? { label: t("subscription.manage"), onPress: () => void Linking.openURL(url) }
        : undefined,
    };
  }

  function SectionView() {
    const { t, locale } = useSubscriptionLanguage();
    const router = useRouter();
    const { subscribe, none } = usePlanWords();
    const subscription = product.useSubscription().data;
    const management = product.useSubscriptionManagement().data;
    const summary = subscriptionSummary({ t, locale, subscription, management, none });
    const { active, plan, status } = summary;
    const url = management?.url;
    if (active === undefined) return null;
    if (active && !status && !url) return null;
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
        {active && url ? (
          <LinkRow label={t("subscription.manage")} onPress={() => void Linking.openURL(url)} />
        ) : null}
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
    useCloseWhenSubscribed(subscribed || (first && needsNoPaywall));
    return <PaywallView />;
  }

  function ProQuestionView({ onDone }: { onDone: () => void }) {
    const { purchases, analytics } = usePaywall();
    return (
      <ProQuestion
        session={product.useSession().data}
        check={product.useRefreshSubscription()}
        purchases={purchases}
        analytics={analytics}
        scene={<ProScene />}
        onDone={onDone}
      />
    );
  }

  function useProQuestion() {
    return product.useSubscription().data?.active === false ? ProQuestionView : undefined;
  }

  return {
    PaywallScreen: PaywallView,
    SubscribeScreen: SubscribeView,
    SubscriptionSection: SectionView,
    useProQuestion,
    useDeleteChoices,
  };
}
