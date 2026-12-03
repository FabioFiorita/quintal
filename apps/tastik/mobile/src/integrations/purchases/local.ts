import type { PurchasesUserId } from "@tastik/client";
import { pricing, type Locale } from "@tastik/i18n";
import { PurchaseFailedError, type Plan, type Purchases, type PurchaseOutcome } from "./plans.ts";

export function createLocalPurchases({
  locale,
  onBought,
}: {
  locale: Locale;
  onBought?: () => void;
}) {
  const bought: { user: PurchasesUserId; planId: string }[] = [];
  let next: PurchaseOutcome | "failed" | undefined;
  const { yearly, weekly } = pricing(locale);
  const offered: Plan[] = [
    { id: "$rc_annual", period: "yearly", price: yearly, freeTrial: true },
    { id: "$rc_weekly", period: "weekly", price: weekly, freeTrial: false },
  ];
  const purchases: Purchases = {
    async plans() {
      return offered.map((plan) => ({ ...plan }));
    },
    async buy(user, planId) {
      const outcome = next ?? "bought";
      next = undefined;
      if (outcome === "failed") throw new PurchaseFailedError("A local purchase was set to fail.");
      if (!offered.some((plan) => plan.id === planId)) {
        throw new PurchaseFailedError(`No plan ${planId} was offered.`);
      }
      if (outcome === "cancelled") return "cancelled";
      bought.push({ user, planId });
      onBought?.();
      return "bought";
    },
    async restore() {},
  };
  return {
    purchases,
    read: () => bought.map((purchase) => ({ ...purchase })),
    nextPurchase: (outcome: PurchaseOutcome | "failed") => {
      next = outcome;
    },
  };
}
