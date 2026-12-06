import { purchasesUserId, useRefreshSubscription, useSession } from "@capshug/client";
import { StorePaywall, type PaywallText } from "@quintal/subscriptions/mobile";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import type { PlanChoice } from "../../integrations/purchases/plans.ts";
import { ErrorState, IconButton, Loading, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../account/problems.ts";

const wording = {
  checkAgain: "paywall.checkAgain",
  notYet: "paywall.notYet",
  purchaseFailed: "paywall.purchaseFailed",
  restoreFailed: "paywall.restoreFailed",
} as const satisfies Record<PaywallText, string>;

export function AccountHeader() {
  const { t } = useLanguage();
  const router = useRouter();
  if (router.canGoBack()) return null;
  return (
    <Stack.Screen
      options={{
        headerLeft: () => (
          <IconButton
            icon="account"
            label={t("account.title")}
            onPress={() => router.push("/account")}
          />
        ),
      }}
    />
  );
}

export function PaywallScreen({
  accountHeader = true,
  onSubscribed,
}: {
  accountHeader?: boolean;
  onSubscribed?: () => void;
}) {
  const { t } = useLanguage();
  const { analytics, purchases } = useIntegrations();
  const session = useSession().data;
  const check = useRefreshSubscription();
  const loading = <Loading label={t("app.title")} />;
  if (!session) return loading;
  const user = purchasesUserId(session);
  return (
    <StorePaywall<PlanChoice>
      account={user}
      identify={() => purchases.identify(user)}
      Paywall={purchases.Paywall}
      check={check}
      funnel={{
        purchaseStarted: (plan) => analytics.purchaseStarted({ period: plan.period }),
        purchaseCompleted: (plan) => {
          analytics.purchaseCompleted({ period: plan.period, free_trial: plan.freeTrial });
          onSubscribed?.();
        },
        purchasesRestored: () => {
          analytics.purchasesRestored();
          onSubscribed?.();
        },
        subscriptionChecked: (active) => {
          analytics.subscriptionChecked({ active });
          if (active) onSubscribed?.();
        },
      }}
      t={(text) => t(wording[text])}
      checkFailure={(error) => problemMessage(t, error)}
      header={accountHeader ? <AccountHeader /> : null}
      loading={loading}
      failure={(retry) => (
        <ErrorState title={t("paywall.loadFailure")} retryLabel={t("app.retry")} onRetry={retry} />
      )}
    />
  );
}
