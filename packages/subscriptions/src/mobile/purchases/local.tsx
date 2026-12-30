import { Pressable, Text, View } from "react-native";
import type { PurchasesUserId } from "../../client/purchases-user.ts";
import type { PlanPeriod } from "../../contracts/codes.pure.ts";
import { useSubscriptionLanguage } from "../language.ts";
import type { PaywallEvents, PaywallProps, PlanChoice, Purchases } from "./purchases.ts";

export type LocalOutcome = "bought" | "cancelled" | "failed";
type LocalRestoreOutcome = "failed";

export function createLocalPurchases({
  prices,
  onBought,
}: {
  prices: Readonly<Record<PlanPeriod, string>>;
  onBought?: () => unknown;
}) {
  const bought: { user: PurchasesUserId; period: PlanChoice["period"] }[] = [];
  let user: PurchasesUserId | undefined;
  let next: LocalOutcome | undefined;
  let nextRestore: LocalRestoreOutcome | undefined;
  let restorable = false;

  const plans = [
    { period: "yearly", freeTrial: true, label: "paywall.yearlyTrial" },
    { period: "monthly", freeTrial: false, label: "paywall.monthly" },
  ] as const;

  async function buy(plan: PlanChoice, events: PaywallEvents) {
    events.onPurchaseStarted(plan);
    const outcome = next ?? "bought";
    next = undefined;
    if (outcome === "failed") return events.onPurchaseFailed();
    if (outcome === "cancelled" || !user) return events.onPurchaseCancelled();
    bought.push({ user, period: plan.period });
    await onBought?.();
    events.onPurchaseCompleted(plan);
  }

  async function restore(account: PurchasesUserId) {
    user = account;
    const outcome = nextRestore;
    nextRestore = undefined;
    if (outcome === "failed") throw new Error("The store didn't answer.");
    if (restorable) await onBought?.();
    return restorable;
  }

  async function restoreFromPaywall(events: PaywallEvents) {
    events.onRestoreStarted();
    const outcome = nextRestore;
    nextRestore = undefined;
    if (outcome === "failed") return events.onRestoreFailed();
    if (!restorable) return events.onNothingRestored();
    await onBought?.();
    events.onRestoreCompleted();
  }

  function Paywall({ variables = {}, ...events }: PaywallProps) {
    const { t } = useSubscriptionLanguage();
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
            accessibilityLabel={t(label, { price: prices[plan.period] })}
            onPress={() => void buy(plan, events)}
            className="min-h-12 justify-center rounded-4xl border border-border px-5"
          >
            <Text className="font-sans text-foreground">
              {t(label, { price: prices[plan.period] })}
            </Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("paywall.restore")}
          onPress={() => void restoreFromPaywall(events)}
          className="min-h-11 items-center justify-center"
        >
          <Text className="font-sans text-muted-foreground">{t("paywall.restore")}</Text>
        </Pressable>
      </View>
    );
  }

  const purchases: Purchases = {
    async logIn(account) {
      user = account;
    },
    restore,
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
