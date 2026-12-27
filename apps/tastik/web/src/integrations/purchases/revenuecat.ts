import type { Package, Purchases as RevenueCat } from "@revenuecat/purchases-js";
import type { PurchasesUserId } from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import type { PlanPeriod } from "@quintal/subscriptions/contracts";
import type { PaywallInPage, PlanChoice } from "./paywall.ts";

const loadRevenueCat = () => import("@revenuecat/purchases-js");

const periods: Partial<Record<`${Package["packageType"]}`, PlanPeriod>> = {
  $rc_annual: "yearly",
  $rc_monthly: "monthly",
};

function choiceOf(rcPackage: Package): PlanChoice | undefined {
  const period = periods[rcPackage.packageType];
  if (!period) return undefined;
  return { period, freeTrial: rcPackage.product.freeTrialPhase !== null };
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

  async function sdkFor(
    user: PurchasesUserId,
    { Purchases }: Awaited<ReturnType<typeof loadRevenueCat>>,
  ) {
    if (current?.user === user) return current.sdk;
    if (current) {
      await current.sdk.changeUser(user);
      current = { user, sdk: current.sdk };
    } else {
      const sdk = Purchases.configure({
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
      const revenueCat = await loadRevenueCat();
      const sdk = await sdkFor(user, revenueCat);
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
        customVariables: {
          list: revenueCat.CustomVariableValue.string(list),
          surface: revenueCat.CustomVariableValue.string("web"),
        },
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
