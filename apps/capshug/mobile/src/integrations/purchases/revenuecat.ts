import type { PurchasesUserId } from "@capshug/client";
import { createElement } from "react";
import Purchases, { type PurchasesPackage } from "react-native-purchases";
import RevenueCatUI from "react-native-purchases-ui";
import type { PaywallEvents, PlanChoice, PlanPeriod, Purchases as Sell } from "./plans.ts";

const periods: Partial<Record<PurchasesPackage["packageType"], PlanPeriod>> = {
  [Purchases.PACKAGE_TYPE.ANNUAL]: "yearly",
  [Purchases.PACKAGE_TYPE.WEEKLY]: "weekly",
};

function choiceOf(rcPackage: PurchasesPackage): PlanChoice | undefined {
  const period = periods[rcPackage.packageType];
  if (!period) return undefined;
  const { introPrice } = rcPackage.product;
  return { period, freeTrial: introPrice !== null && introPrice.price === 0 };
}

async function linkAnalytics(analyticsId: (() => Promise<string>) | undefined) {
  if (!analyticsId) return;
  try {
    await Purchases.setAttributes({ $posthogUserId: await analyticsId() });
  } catch {
    return;
  }
}

export function createRevenueCatPurchases(
  apiKey: string,
  { allowTestStore, analyticsId }: { allowTestStore: boolean; analyticsId?: () => Promise<string> },
): Sell {
  let current: PurchasesUserId | undefined;
  let started: PlanChoice | undefined;

  function Paywall(events: PaywallEvents) {
    return createElement(RevenueCatUI.Paywall, {
      style: { flex: 1 },
      onPurchaseStarted: ({ packageBeingPurchased }) => {
        started = choiceOf(packageBeingPurchased);
        if (started) events.onPurchaseStarted(started);
      },
      onPurchaseCompleted: () => {
        if (started) events.onPurchaseCompleted(started);
      },
      onPurchaseError: () => events.onPurchaseFailed(),
      onRestoreCompleted: () => events.onRestoreCompleted(),
      onRestoreError: () => events.onRestoreFailed(),
    });
  }

  return {
    async identify(user) {
      if (current === user) return;
      if (current === undefined) {
        Purchases.configure({
          apiKey,
          appUserID: user,
          dangerousSettings: allowTestStore
            ? { forceAllowTestStoreInReleaseBuilds: true }
            : undefined,
        });
        if (!(await Purchases.isConfigured())) throw new Error("RevenueCat didn't start.");
      } else {
        await Purchases.logIn(user);
      }
      current = user;
      await linkAnalytics(analyticsId);
    },
    Paywall,
  };
}
