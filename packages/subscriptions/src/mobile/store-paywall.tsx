import { useQuery } from "@tanstack/react-query";
import { useState, type ComponentType, type ReactNode } from "react";
import { View } from "react-native";
import { Button, Text } from "@quintal/ui/mobile";
import type { Subscription } from "../contracts/schemas.ts";

export interface StorePaywallEvents<Plan> {
  onPurchaseStarted: (plan: Plan) => void;
  onPurchaseCompleted: (plan: Plan) => void;
  onPurchaseFailed: () => void;
  onPurchaseCancelled: () => void;
  onRestoreStarted: () => void;
  onRestoreCompleted: () => void;
  onNothingRestored: () => void;
  onRestoreFailed: () => void;
}

export type PaywallVariables = Readonly<Record<string, string>>;

export interface StorePaywallProps<Plan> extends StorePaywallEvents<Plan> {
  variables?: PaywallVariables;
}

export interface PaywallFunnel<Plan> {
  purchaseStarted: (plan: Plan) => void;
  purchaseCompleted: (plan: Plan) => void;
  purchasesRestored: () => void;
  subscriptionChecked: (active: boolean) => void;
}

export interface SubscriptionCheck {
  mutateAsync: (variables: undefined) => Promise<Subscription>;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data?: Subscription;
}

export type PaywallText = "checkAgain" | "notYet" | "purchaseFailed" | "restoreFailed";

type Problem = "purchaseFailed" | "restoreFailed" | "notYet" | undefined;

export function StorePaywall<Plan>({
  prefix,
  account,
  logIn,
  Paywall,
  variables,
  check,
  funnel,
  onSubscribed,
  t,
  checkFailure,
  header,
  loading,
  failure,
}: {
  prefix: string;
  account: string;
  logIn: () => Promise<void>;
  Paywall: ComponentType<StorePaywallProps<Plan>>;
  variables?: PaywallVariables;
  check: SubscriptionCheck;
  funnel: PaywallFunnel<Plan>;
  onSubscribed?: () => void;
  t: (text: PaywallText) => string;
  checkFailure: (error: unknown) => string;
  header?: ReactNode;
  loading: ReactNode;
  failure: (retry: () => void) => ReactNode;
}) {
  const [problem, setProblem] = useState<Problem>();
  const [storeBusy, setStoreBusy] = useState(false);
  const loggedIn = useQuery({
    queryKey: [prefix, "purchases", "logIn", account],
    queryFn: async () => {
      await logIn();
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

  if (loggedIn.isPending) return loading;
  if (loggedIn.isError) {
    return (
      <>
        {header}
        {failure(() => void loggedIn.refetch())}
      </>
    );
  }
  const message = problem
    ? t(problem)
    : check.isError
      ? checkFailure(check.error)
      : check.data?.active === false
        ? t("notYet")
        : undefined;
  return (
    <View className="flex-1 bg-background">
      {header}
      <Paywall
        variables={variables}
        onPurchaseStarted={(plan) => {
          setProblem(undefined);
          setStoreBusy(true);
          funnel.purchaseStarted(plan);
        }}
        onPurchaseCompleted={(plan) => {
          setStoreBusy(false);
          funnel.purchaseCompleted(plan);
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
          funnel.purchasesRestored();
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
          label={t("checkAgain")}
          largestScale={1.6}
          loading={check.isPending}
          disabled={storeBusy}
          onPress={() => void checkSubscription(funnel.subscriptionChecked)}
        />
      </View>
    </View>
  );
}
