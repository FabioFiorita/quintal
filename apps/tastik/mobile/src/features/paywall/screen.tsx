import { StorePaywall, type PaywallText } from "@quintal/subscriptions/mobile";
import {
  purchasesUserId,
  useRefreshSubscription,
  useSession,
  useSubscription,
} from "@tastik/client";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import type { PlanChoice } from "../../integrations/purchases/plans.ts";
import { ErrorState, IconButton, Loading, useLanguage, useWhenReady } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

const wording = {
  checkAgain: "paywall.checkAgain",
  notYet: "paywall.notYet",
  purchaseFailed: "paywall.purchaseFailed",
  restoreFailed: "paywall.restoreFailed",
} as const satisfies Record<PaywallText, string>;

export function PaywallScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { analytics, purchases } = useIntegrations();
  const session = useSession().data;
  const check = useRefreshSubscription();
  const subscribed = useSubscription().data?.active === true;
  const overLists = router.canGoBack();
  useWhenReady(subscribed ? "subscribed" : undefined, () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  });
  const header = overLists ? null : (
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
        purchaseCompleted: (plan) =>
          analytics.purchaseCompleted({ period: plan.period, free_trial: plan.freeTrial }),
        purchasesRestored: () => analytics.purchasesRestored(),
        subscriptionChecked: (active) => analytics.subscriptionChecked({ active }),
      }}
      t={(text) => t(wording[text])}
      checkFailure={(error) => problemMessage(t, error)}
      header={header}
      loading={loading}
      failure={(retry) => (
        <ErrorState title={t("paywall.loadFailure")} retryLabel={t("app.retry")} onRetry={retry} />
      )}
    />
  );
}
