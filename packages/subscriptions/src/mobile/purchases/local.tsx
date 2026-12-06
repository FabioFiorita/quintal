import { Pressable, Text, View } from "react-native";
import type { PurchasesUserId } from "../../client/purchases-user.ts";
import type { PaywallEvents, PlanChoice, Purchases } from "./purchases.ts";

export type LocalOutcome = "bought" | "cancelled" | "failed";

/** The product's words for the stand-in paywall: each plan with its price, and restore. */
export interface LocalPaywallLabels {
  yearly: string;
  monthly: string;
  restore: string;
}

export function createLocalPurchases({
  labels,
  onBought,
}: {
  labels: LocalPaywallLabels;
  onBought?: () => void;
}) {
  const bought: { user: PurchasesUserId; period: PlanChoice["period"] }[] = [];
  let user: PurchasesUserId | undefined;
  let next: LocalOutcome | undefined;
  let restorable = false;

  const plans = [
    { period: "yearly", freeTrial: true, label: labels.yearly },
    { period: "monthly", freeTrial: false, label: labels.monthly },
  ] as const;

  function buy(plan: PlanChoice, events: PaywallEvents) {
    events.onPurchaseStarted(plan);
    const outcome = next ?? "bought";
    next = undefined;
    if (outcome === "failed") return events.onPurchaseFailed();
    if (outcome === "cancelled" || !user) return;
    bought.push({ user, period: plan.period });
    onBought?.();
    events.onPurchaseCompleted(plan);
  }

  function restore(events: PaywallEvents) {
    if (!restorable) return events.onRestoreFailed();
    onBought?.();
    events.onRestoreCompleted();
  }

  function Paywall(events: PaywallEvents) {
    return (
      <View className="flex-1 justify-center gap-3 px-4">
        {plans.map(({ label, ...plan }) => (
          <Pressable
            key={plan.period}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => buy(plan, events)}
            className="min-h-12 justify-center rounded-4xl border border-border px-5"
          >
            <Text className="font-sans text-foreground">{label}</Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={labels.restore}
          onPress={() => restore(events)}
          className="min-h-11 items-center justify-center"
        >
          <Text className="font-sans text-muted-foreground">{labels.restore}</Text>
        </Pressable>
      </View>
    );
  }

  const purchases: Purchases = {
    async logIn(account) {
      user = account;
    },
    Paywall,
  };
  return {
    purchases,
    read: () => bought.map((purchase) => ({ ...purchase })),
    nextPurchase: (outcome: LocalOutcome) => {
      next = outcome;
    },
    storeHoldsPurchase: () => {
      restorable = true;
    },
  };
}
