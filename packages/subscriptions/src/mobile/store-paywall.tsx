import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import type { Session } from "@quintal/auth/contracts";
import { AccountButton } from "@quintal/auth/mobile";
import type { EventAnalytics } from "@quintal/integrations/analytics";
import {
  Button,
  ErrorState,
  FloatingHeader,
  Loading,
  StepRow,
  Text,
  useFirstInStack,
} from "@quintal/ui/mobile";
import { purchasesUserId, type PurchasesUserId } from "../client/purchases-user.ts";
import type { phonePurchaseEventSchemas } from "../contracts/events.ts";
import { useSubscriptionCheck, type SubscriptionCheck } from "../client/subscription-check.ts";
import { subscriptionProblem } from "../client/subscription-problem.ts";
import { useSubscriptionLanguage } from "./language.ts";
import type { PaywallVariables, Purchases } from "./purchases/purchases.ts";

export interface StorePaywallProps {
  prefix: string;
  session: Session | null | undefined;
  purchases: Purchases;
  variables: PaywallVariables | undefined;
  check: SubscriptionCheck;
  analytics: EventAnalytics<typeof phonePurchaseEventSchemas>;
  accountHeader?: boolean;
  onPurchased?: () => void;
  onSubscribed?: () => void;
}

export function StorePaywall({ session, variables, ...paywall }: StorePaywallProps) {
  const { t } = useSubscriptionLanguage();
  if (!session || !variables) return <Loading label={t("app.title")} />;
  return <AccountPaywall {...paywall} account={purchasesUserId(session)} variables={variables} />;
}

function AccountHeader() {
  if (!useFirstInStack()) return null;
  return (
    <FloatingHeader fullWidth>
      <StepRow overArt left={<AccountButton />} />
    </FloatingHeader>
  );
}

function AccountPaywall({
  prefix,
  account,
  purchases,
  variables,
  check,
  analytics,
  accountHeader = true,
  onPurchased,
  onSubscribed,
}: Omit<StorePaywallProps, "session" | "variables"> & {
  account: PurchasesUserId;
  variables: PaywallVariables;
}) {
  const { t } = useSubscriptionLanguage();
  const header = accountHeader ? <AccountHeader /> : null;
  const subscription = useSubscriptionCheck(check, onSubscribed);
  const [storeBusy, setStoreBusy] = useState(false);
  const loggedIn = useQuery({
    queryKey: [prefix, "purchases", "logIn", account],
    queryFn: async () => {
      await purchases.logIn(account);
      return account;
    },
  });

  if (loggedIn.isPending) return <Loading label={t("app.title")} />;
  if (loggedIn.isError) {
    return (
      <>
        {header}
        <ErrorState title={t("paywall.loadFailure")} onRetry={() => void loggedIn.refetch()} />
      </>
    );
  }
  const message = subscription.problem
    ? t(`paywall.${subscription.problem}`)
    : subscription.error
      ? t(subscriptionProblem(subscription.error))
      : undefined;
  const checkAgain = () =>
    subscription.ask((active) => analytics.record("subscription_checked", { active }));
  return (
    <View className="flex-1 bg-background">
      {header}
      <View aria-hidden={subscription.checking} className="w-full flex-1">
        <purchases.Paywall
          variables={variables}
          onPurchaseStarted={(plan) => {
            subscription.clear();
            setStoreBusy(true);
            analytics.record("purchase_started", { period: plan.period });
          }}
          onPurchaseCompleted={(plan) => {
            setStoreBusy(false);
            analytics.record("purchase_completed", {
              period: plan.period,
              free_trial: plan.freeTrial,
            });
            onPurchased?.();
            void subscription.ask();
          }}
          onPurchaseFailed={() => {
            setStoreBusy(false);
            subscription.say("purchaseFailed");
            analytics.record("purchase_failed", {});
          }}
          onPurchaseCancelled={() => setStoreBusy(false)}
          onRestoreStarted={() => {
            subscription.clear();
            setStoreBusy(true);
          }}
          onRestoreCompleted={() => {
            setStoreBusy(false);
            analytics.record("purchases_restored", {});
            void subscription.ask();
          }}
          onNothingRestored={() => {
            setStoreBusy(false);
            void checkAgain();
          }}
          onRestoreFailed={() => {
            setStoreBusy(false);
            void checkAgain().then((active) => {
              if (!active) subscription.say("restoreFailed");
            });
          }}
        />
        {message ? (
          <View className="w-full max-w-xl items-center gap-2 self-center px-4 pb-6 pt-2">
            <Text variant="error" center largestScale={1.6}>
              {message}
            </Text>
            <Button
              kind="secondary"
              size="compact"
              label={t("app.retry")}
              largestScale={1.6}
              disabled={storeBusy}
              onPress={() => void checkAgain()}
            />
          </View>
        ) : null}
      </View>
      {subscription.checking ? (
        <View className="absolute inset-0">
          <Loading label={t("app.title")} />
        </View>
      ) : null}
    </View>
  );
}
