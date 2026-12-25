import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import type { Session } from "@quintal/auth/contracts";
import { AccountButton } from "@quintal/auth/mobile";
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
import type { PlanPeriod } from "../contracts/codes.pure.ts";
import type { Subscription } from "../contracts/schemas.ts";
import { subscriptionProblem } from "../client/subscription-problem.ts";
import { useSubscriptionLanguage } from "./language.ts";
import type { PaywallVariables, Purchases } from "./purchases/purchases.ts";

export interface PaywallAnalytics {
  purchaseStarted(properties: { period: PlanPeriod }): void;
  purchaseCompleted(properties: { period: PlanPeriod; free_trial: boolean }): void;
  purchasesRestored(): void;
  subscriptionChecked(properties: { active: boolean }): void;
}

export interface SubscriptionCheck {
  mutateAsync: (variables: undefined) => Promise<Subscription>;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data?: Subscription;
}

type Problem = "purchaseFailed" | "restoreFailed" | "notYet";

export interface StorePaywallProps {
  prefix: string;
  session: Session | null | undefined;
  purchases: Purchases;
  variables: PaywallVariables | undefined;
  check: SubscriptionCheck;
  analytics: PaywallAnalytics;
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
    <FloatingHeader>
      <StepRow left={<AccountButton />} />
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
  const [problem, setProblem] = useState<Problem>();
  const [storeBusy, setStoreBusy] = useState(false);
  const loggedIn = useQuery({
    queryKey: [prefix, "purchases", "logIn", account],
    queryFn: async () => {
      await purchases.logIn(account);
      return account;
    },
  });

  async function checkSubscription(answered?: (active: boolean) => void) {
    setProblem(undefined);
    const subscription = await check.mutateAsync(undefined).catch(() => undefined);
    if (!subscription) return;
    answered?.(subscription.active);
    if (subscription.active) onSubscribed?.();
  }

  if (loggedIn.isPending) return <Loading label={t("app.title")} />;
  if (loggedIn.isError) {
    return (
      <>
        {header}
        <ErrorState title={t("paywall.loadFailure")} onRetry={() => void loggedIn.refetch()} />
      </>
    );
  }
  const message = problem
    ? t(`paywall.${problem}`)
    : check.isError
      ? t(subscriptionProblem(check.error))
      : check.data?.active === false
        ? t("paywall.notYet")
        : undefined;
  return (
    <View className="flex-1 bg-background">
      {header}
      <View className="w-full max-w-xl flex-1 self-center">
        <purchases.Paywall
          variables={variables}
          onPurchaseStarted={(plan) => {
            setProblem(undefined);
            setStoreBusy(true);
            analytics.purchaseStarted({ period: plan.period });
          }}
          onPurchaseCompleted={(plan) => {
            setStoreBusy(false);
            analytics.purchaseCompleted({ period: plan.period, free_trial: plan.freeTrial });
            onPurchased?.();
            void checkSubscription();
          }}
          onPurchaseFailed={() => {
            setStoreBusy(false);
            setProblem("purchaseFailed");
          }}
          onPurchaseCancelled={() => setStoreBusy(false)}
          onRestoreStarted={() => {
            setProblem(undefined);
            setStoreBusy(true);
          }}
          onRestoreCompleted={() => {
            setStoreBusy(false);
            analytics.purchasesRestored();
            void checkSubscription();
          }}
          onNothingRestored={() => {
            setStoreBusy(false);
            setProblem("notYet");
          }}
          onRestoreFailed={() => {
            setStoreBusy(false);
            setProblem("restoreFailed");
          }}
        />
        <View className="gap-2 px-4 pb-6 pt-2">
          {message ? (
            <Text variant="error" center largestScale={1.6}>
              {message}
            </Text>
          ) : null}
          <Button
            kind="secondary"
            label={t("paywall.checkAgain")}
            largestScale={1.6}
            loading={check.isPending}
            disabled={storeBusy}
            onPress={() =>
              void checkSubscription((active) => analytics.subscriptionChecked({ active }))
            }
          />
        </View>
      </View>
    </View>
  );
}
