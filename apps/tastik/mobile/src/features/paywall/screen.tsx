import { StorePaywall, type PaywallText, type PlanChoice } from "@quintal/subscriptions/mobile";
import {
  purchasesUserId,
  usePaywallList,
  useRefreshSubscription,
  useSession,
  useSubscription,
} from "@tastik/client";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ErrorState,
  IconButton,
  Loading,
  useCloseWhenSubscribed,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

const wording = {
  checkAgain: "paywall.checkAgain",
  notYet: "paywall.notYet",
  purchaseFailed: "paywall.purchaseFailed",
  restoreFailed: "paywall.restoreFailed",
} as const satisfies Record<PaywallText, string>;

export function AccountHeader() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <Stack.Screen
      options={{
        headerLeft: ({ canGoBack }) =>
          canGoBack ? null : (
            <IconButton
              icon="account"
              label={t("account.title")}
              onPress={() => router.navigate("/account")}
            />
          ),
      }}
    />
  );
}

export function SubscribeScreen() {
  useCloseWhenSubscribed(useSubscription().data?.active === true, "account");
  return <PaywallScreen />;
}

export function PaywallScreen({
  accountHeader = true,
  onSubscribed,
}: {
  accountHeader?: boolean;
  onSubscribed?: () => void;
}) {
  const { t } = useLanguage();
  const { analytics, purchases, starterList } = useIntegrations();
  const session = useSession().data;
  const check = useRefreshSubscription();
  const list = usePaywallList(starterList, t("paywall.yourLists"));
  const loading = <Loading label={t("app.title")} />;
  if (!session || list === undefined) return loading;
  const user = purchasesUserId(session);
  return (
    <StorePaywall<PlanChoice>
      account={user}
      logIn={() => purchases.logIn(user)}
      Paywall={purchases.Paywall}
      variables={{ list }}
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
