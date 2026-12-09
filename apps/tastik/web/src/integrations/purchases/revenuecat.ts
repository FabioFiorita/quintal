import {
  CustomVariableValue,
  PackageType,
  Purchases as RevenueCat,
  type Package,
} from "@revenuecat/purchases-js";
import type { PurchasesUserId } from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import type { PlanPeriod } from "@quintal/subscriptions/contracts";
import type { PaywallInPage, PlanChoice } from "./paywall.ts";

const periods: Partial<Record<PackageType, PlanPeriod>> = {
  [PackageType.Annual]: "yearly",
  [PackageType.Monthly]: "monthly",
};

function choiceOf(rcPackage: Package): PlanChoice | undefined {
  const period = periods[rcPackage.packageType];
  if (!period) return undefined;
  return { period, freeTrial: rcPackage.webBillingProduct.freeTrialPhase !== null };
}

export function createRevenueCatPurchases(
  apiKey: string,
  {
    locale,
    previewOffering,
    proxyURL,
  }: { locale: Locale; previewOffering?: string | undefined; proxyURL?: string },
): PaywallInPage {
  let current: { user: PurchasesUserId; sdk: RevenueCat } | undefined;

  async function sdkFor(user: PurchasesUserId) {
    if (current?.user === user) return current.sdk;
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
    checkout: "inPage",
    async presentPaywall({ user, target, list, onPurchaseStarted, onPurchaseFailed }) {
      const sdk = await sdkFor(user);
      const offerings = await sdk.getOfferings();
      const offering =
        previewOffering === undefined ? offerings.current : offerings.all[previewOffering];
      if (!offering) {
        throw new Error(`RevenueCat has no offering ${previewOffering ?? "marked current"}.`);
      }
      const { selectedPackage } = await sdk.presentPaywall({
        htmlTarget: target,
        offering,
        selectedLocale: locale,
        hideBackButtons: true,
        customVariables: { list: CustomVariableValue.string(list) },
        listener: {
          onPurchaseStarted: (rcPackage) => {
            const plan = choiceOf(rcPackage);
            if (plan) onPurchaseStarted(plan);
          },
          onPurchaseError: () => onPurchaseFailed(),
        },
      });
      return choiceOf(selectedPackage);
    },
  };
}
