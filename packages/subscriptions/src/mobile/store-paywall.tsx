import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { Session } from "@quintal/auth/contracts";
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
import type { PaywallVariables, Purchases } from "./purchases/purchases.ts";
import type { SubscriptionScreenKey, TranslateSubscriptionScreen } from "./wording.ts";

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
  translate: TranslateSubscriptionScreen;
  checkFailure: (error: unknown) => string;
  accountButton?: ReactNode;
  onPurchased?: () => void;
  onSubscribed?: () => void;
}

function AccountHeader({ button }: { button: ReactNode }) {
  if (!useFirstInStack()) return null;
  return (
    <FloatingHeader>
      <StepRow left={button} />
    </FloatingHeader>
  );
}

export function StorePaywall({ session, variables, ...paywall }: StorePaywallProps) {
  if (!session || !variables) {
    return <Loading label={paywall.translate("app.title", { date: "" })} />;
  }
  return <AccountPaywall {...paywall} account={purchasesUserId(session)} variables={variables} />;
}

function AccountPaywall({
  prefix,
  account,
  purchases,
  variables,
  check,
  analytics,
  translate,
  checkFailure,
  accountButton,
  onPurchased,
  onSubscribed,
}: Omit<StorePaywallProps, "session" | "variables"> & {
  account: PurchasesUserId;
  variables: PaywallVariables;
}) {
  const t = (key: SubscriptionScreenKey) => translate(key, { date: "" });
  const header = accountButton ? <AccountHeader button={accountButton} /> : null;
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
        <ErrorState
          title={t("paywall.loadFailure")}
          retryLabel={t("app.retry")}
          onRetry={() => void loggedIn.refetch()}
        />
      </>
    );
  }
  const message = problem
    ? t(`paywall.${problem}`)
    : check.isError
      ? checkFailure(check.error)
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
