import type { PurchasesUserId } from "@capshug/client";
import { pricing, translator, type Locale } from "@capshug/i18n";
import { Pressable, Text, View } from "react-native";
import type { PaywallEvents, PlanChoice, Purchases } from "./plans.ts";

export type LocalOutcome = "bought" | "cancelled" | "failed";

export function createLocalPurchases({
  locale,
  onBought,
}: {
  locale: Locale;
  onBought?: () => void;
}) {
  const t = translator(locale);
  const { yearly, monthly } = pricing(locale);
  const bought: { user: PurchasesUserId; period: PlanChoice["period"] }[] = [];
  let user: PurchasesUserId | undefined;
  let next: LocalOutcome | undefined;
  let restorable = false;

  const plans = [
    { period: "yearly", freeTrial: true, label: t("paywall.yearlyTrial", { price: yearly }) },
    { period: "monthly", freeTrial: false, label: t("paywall.monthly", { price: monthly }) },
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
          accessibilityLabel={t("paywall.restore")}
          onPress={() => restore(events)}
          className="min-h-11 items-center justify-center"
        >
          <Text className="font-sans text-muted-foreground">{t("paywall.restore")}</Text>
        </Pressable>
      </View>
    );
  }

  const purchases: Purchases = {
    async identify(account) {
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
