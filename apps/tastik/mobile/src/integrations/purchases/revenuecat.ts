import type { PurchasesUserId } from "@tastik/client";
import Purchases, { type PurchasesPackage } from "react-native-purchases";
import {
  PurchaseFailedError,
  type Plan,
  type PlanPeriod,
  type Purchases as Sell,
} from "./plans.ts";

const periods: Partial<Record<PurchasesPackage["packageType"], PlanPeriod>> = {
  [Purchases.PACKAGE_TYPE.ANNUAL]: "yearly",
  [Purchases.PACKAGE_TYPE.WEEKLY]: "weekly",
};

function cancelled(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
  );
}

export function createRevenueCatPurchases(
  apiKey: string,
  { allowTestStore }: { allowTestStore: boolean },
): Sell {
  let current: PurchasesUserId | undefined;
  const packages = new Map<string, PurchasesPackage>();

  async function signInAs(user: PurchasesUserId) {
    if (current === user) return;
    packages.clear();
    if (current === undefined) {
      Purchases.configure({
        apiKey,
        appUserID: user,
        dangerousSettings: allowTestStore
          ? { forceAllowTestStoreInReleaseBuilds: true }
          : undefined,
      });
    } else {
      await Purchases.logIn(user);
    }
    current = user;
  }

  return {
    async plans(user) {
      await signInAs(user);
      const offerings = await Purchases.getOfferings();
      const plans: Plan[] = [];
      for (const rcPackage of offerings.current?.availablePackages ?? []) {
        const period = periods[rcPackage.packageType];
        if (!period) continue;
        packages.set(rcPackage.identifier, rcPackage);
        const { priceString, introPrice } = rcPackage.product;
        plans.push({
          id: rcPackage.identifier,
          period,
          price: priceString,
          freeTrial: introPrice !== null && introPrice.price === 0,
        });
      }
      return plans.sort((a, b) => (a.period === "yearly" ? -1 : b.period === "yearly" ? 1 : 0));
    },
    async buy(user, planId) {
      await signInAs(user);
      const rcPackage = packages.get(planId);
      if (!rcPackage) throw new PurchaseFailedError(`No plan ${planId} was offered.`);
      try {
        await Purchases.purchasePackage(rcPackage);
        return "bought";
      } catch (error) {
        if (cancelled(error)) return "cancelled";
        throw new PurchaseFailedError(error);
      }
    },
    async restore(user) {
      await signInAs(user);
      await Purchases.restorePurchases();
    },
  };
}
