import {
  ErrorCode,
  PackageType,
  Purchases as RevenueCat,
  PurchasesError,
  type Package,
} from "@revenuecat/purchases-js";
import type { PurchasesUserId } from "@tastik/client";
import { planPeriods, type PlanPeriod } from "./periods.ts";
import { PurchaseFailedError, type Plan, type Purchases } from "./plans.ts";

const periods: Partial<Record<PackageType, PlanPeriod>> = {
  [PackageType.Annual]: "yearly",
  [PackageType.Monthly]: "monthly",
  [PackageType.Weekly]: "weekly",
};

export function createRevenueCatPurchases(
  apiKey: string,
  { proxyURL }: { proxyURL?: string } = {},
): Purchases {
  let current: { user: PurchasesUserId; sdk: RevenueCat } | undefined;
  const packages = new Map<string, Package>();

  async function sdkFor(user: PurchasesUserId) {
    if (current?.user === user) return current.sdk;
    packages.clear();
    if (current) {
      await current.sdk.changeUser(user);
      current = { user, sdk: current.sdk };
    } else {
      const sdk = RevenueCat.configure({
        apiKey,
        appUserId: user,
        httpConfig: proxyURL ? { proxyURL } : undefined,
      });
      current = { user, sdk };
    }
    return current.sdk;
  }

  return {
    async plans(user) {
      const offerings = await (await sdkFor(user)).getOfferings();
      const plans: Plan[] = [];
      for (const rcPackage of offerings.current?.availablePackages ?? []) {
        const period = periods[rcPackage.packageType];
        if (!period) continue;
        packages.set(rcPackage.identifier, rcPackage);
        const product = rcPackage.webBillingProduct;
        plans.push({
          id: rcPackage.identifier,
          period,
          price: product.currentPrice.formattedPrice,
          freeTrial: product.freeTrialPhase !== null,
        });
      }
      return plans.sort((a, b) => planPeriods.indexOf(a.period) - planPeriods.indexOf(b.period));
    },
    async buy(user, planId) {
      const sdk = await sdkFor(user);
      const rcPackage = packages.get(planId);
      if (!rcPackage) throw new PurchaseFailedError(`No plan ${planId} was offered.`);
      try {
        await sdk.purchase({ rcPackage });
        return "bought";
      } catch (error) {
        if (error instanceof PurchasesError && error.errorCode === ErrorCode.UserCancelledError) {
          return "cancelled";
        }
        throw new PurchaseFailedError(error);
      }
    },
  };
}
