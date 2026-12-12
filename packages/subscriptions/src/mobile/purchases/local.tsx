import { Pressable, Text, View } from "react-native";
import type { PurchasesUserId } from "../../client/purchases-user.ts";
import type { PaywallEvents, PaywallProps, PlanChoice, Purchases } from "./purchases.ts";

export type LocalOutcome = "bought" | "cancelled" | "failed";
type LocalRestoreOutcome = "failed";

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
  let nextRestore: LocalRestoreOutcome | undefined;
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
    if (outcome === "cancelled" || !user) return events.onPurchaseCancelled();
    bought.push({ user, period: plan.period });
    onBought?.();
    events.onPurchaseCompleted(plan);
  }

  function restore(events: PaywallEvents) {
    events.onRestoreStarted();
    const outcome = nextRestore;
    nextRestore = undefined;
    if (outcome === "failed") return events.onRestoreFailed();
    if (!restorable) return events.onNothingRestored();
    onBought?.();
    events.onRestoreCompleted();
  }

  function Paywall({ variables = {}, ...events }: PaywallProps) {
    return (
      <View className="flex-1 justify-center gap-3 px-4">
        {Object.entries(variables).map(([name, value]) => (
          <Text key={name} className="font-sans text-foreground">
            {value}
          </Text>
        ))}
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
    async sync(account) {
      user = account;
      if (restorable) onBought?.();
    },
    Paywall,
  };
  return {
    purchases,
    read: () => bought.map((purchase) => ({ ...purchase })),
    nextPurchase: (outcome: LocalOutcome) => {
      next = outcome;
    },
    nextRestore: (outcome: LocalRestoreOutcome) => {
      nextRestore = outcome;
    },
    storeHoldsPurchase: () => {
      restorable = true;
    },
  };
}
