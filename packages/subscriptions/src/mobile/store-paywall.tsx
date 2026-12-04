import { useQuery } from "@tanstack/react-query";
import { useState, type ComponentType, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { Subscription } from "../contracts/schemas.ts";

export interface StorePaywallEvents<Plan> {
  onPurchaseStarted: (plan: Plan) => void;
  onPurchaseCompleted: (plan: Plan) => void;
  onPurchaseFailed: () => void;
  onRestoreCompleted: () => void;
  onRestoreFailed: () => void;
}

export interface PaywallFunnel<Plan> {
  purchaseStarted: (plan: Plan) => void;
  purchaseCompleted: (plan: Plan) => void;
  purchasesRestored: () => void;
  subscriptionChecked: (active: boolean) => void;
}

export interface SubscriptionCheck {
  mutate: (
    variables: undefined,
    options?: { onSuccess?: (subscription: Subscription) => void },
  ) => void;
  isError: boolean;
  error: unknown;
  data?: Subscription;
}

export type PaywallText = "checkAgain" | "notYet" | "purchaseFailed" | "restoreFailed";

type Problem = "purchaseFailed" | "restoreFailed" | undefined;

export function StorePaywall<Plan>({
  account,
  identify,
  Paywall,
  check,
  funnel,
  t,
  checkFailure,
  header,
  loading,
  failure,
}: {
  account: string;
  identify: () => Promise<void>;
  Paywall: ComponentType<StorePaywallEvents<Plan>>;
  check: SubscriptionCheck;
  funnel: PaywallFunnel<Plan>;
  t: (text: PaywallText) => string;
  checkFailure: (error: unknown) => string;
  header?: ReactNode;
  loading: ReactNode;
  failure: (retry: () => void) => ReactNode;
}) {
  const [problem, setProblem] = useState<Problem>();
  const identified = useQuery({
    queryKey: ["purchases", "identify", account],
    queryFn: async () => {
      await identify();
      return account;
    },
  });

  function checkAfterStore() {
    setProblem(undefined);
    check.mutate(undefined);
  }

  if (identified.isPending) return loading;
  if (identified.isError) {
    return (
      <>
        {header}
        {failure(() => void identified.refetch())}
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
        onPurchaseStarted={(plan) => {
          setProblem(undefined);
          funnel.purchaseStarted(plan);
        }}
        onPurchaseCompleted={(plan) => {
          funnel.purchaseCompleted(plan);
          checkAfterStore();
        }}
        onPurchaseFailed={() => setProblem("purchaseFailed")}
        onRestoreCompleted={() => {
          funnel.purchasesRestored();
          checkAfterStore();
        }}
        onRestoreFailed={() => setProblem("restoreFailed")}
      />
      <View className="items-center gap-2 px-4 pb-6 pt-2">
        {message ? (
          <Text accessibilityRole="alert" className="text-center font-sans text-destructive">
            {message}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("checkAgain")}
          onPress={() => {
            setProblem(undefined);
            check.mutate(undefined, {
              onSuccess: (subscription) => funnel.subscriptionChecked(subscription.active),
            });
          }}
          className="min-h-11 justify-center px-3"
        >
          <Text className="font-sans text-[15px] text-muted-foreground underline">
            {t("checkAgain")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
