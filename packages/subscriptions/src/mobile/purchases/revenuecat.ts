import type { PurchasesUserId } from "../../client/purchases-user.ts";
import { createElement } from "react";
import Purchases, {
  type CustomerInfo,
  type PurchasesOffering,
  type PurchasesPackage,
} from "react-native-purchases";
import RevenueCatUI, { CustomVariableValue, type CustomVariables } from "react-native-purchases-ui";
import type { PlanPeriod } from "../../contracts/codes.pure.ts";
import type {
  PaywallProps,
  PaywallVariables,
  PlanChoice,
  Purchases as PhonePurchases,
} from "./purchases.ts";

const periods: Partial<Record<PurchasesPackage["packageType"], PlanPeriod>> = {
  [Purchases.PACKAGE_TYPE.ANNUAL]: "yearly",
  [Purchases.PACKAGE_TYPE.MONTHLY]: "monthly",
};

function choiceOf(rcPackage: PurchasesPackage): PlanChoice | undefined {
  const period = periods[rcPackage.packageType];
  if (!period) return undefined;
  const { introPrice } = rcPackage.product;
  return { period, freeTrial: introPrice !== null && introPrice.price === 0 };
}

function customVariables(variables: PaywallVariables | undefined): CustomVariables | undefined {
  if (!variables) return undefined;
  return Object.fromEntries(
    Object.entries(variables).map(([name, value]) => [name, CustomVariableValue.string(value)]),
  );
}

function subscribed(customerInfo: CustomerInfo): boolean {
  return Object.keys(customerInfo.entitlements.active).length > 0;
}

async function offeringNamed(identifier: string): Promise<PurchasesOffering> {
  const offering = (await Purchases.getOfferings()).all[identifier];
  if (!offering) throw new Error(`RevenueCat has no offering ${identifier}.`);
  return offering;
}

export function createRevenueCatPurchases(
  apiKey: string,
  {
    allowTestStore,
    previewOffering,
    onBought,
  }: {
    allowTestStore: boolean;
    previewOffering?: string | undefined;
    onBought?: (() => void) | undefined;
  },
): PhonePurchases {
  const preview = __DEV__ ? previewOffering : undefined;
  let current: PurchasesUserId | undefined;
  let started: PlanChoice | undefined;
  let offering: PurchasesOffering | undefined;

  function Paywall({ variables, ...events }: PaywallProps) {
    return createElement(RevenueCatUI.Paywall, {
      style: { flex: 1 },
      options: { offering, customVariables: customVariables(variables) },
      onPurchaseStarted: ({ packageBeingPurchased }) => {
        started = choiceOf(packageBeingPurchased);
        if (started) events.onPurchaseStarted(started);
      },
      onPurchaseCompleted: () => {
        onBought?.();
        if (started) events.onPurchaseCompleted(started);
      },
      onPurchaseError: () => events.onPurchaseFailed(),
      onPurchaseCancelled: () => events.onPurchaseCancelled(),
      onRestoreStarted: () => events.onRestoreStarted(),
      onRestoreCompleted: ({ customerInfo }) => {
        if (!subscribed(customerInfo)) return events.onNothingRestored();
        onBought?.();
        events.onRestoreCompleted();
      },
      onRestoreError: () => events.onRestoreFailed(),
    });
  }

  let pendingLogin = Promise.resolve();
  function logIn(user: PurchasesUserId) {
    const login = pendingLogin.then(() => identify(user));
    pendingLogin = login.catch(() => {});
    return login;
  }

  async function identify(user: PurchasesUserId) {
    if (current === undefined) {
      Purchases.configure({
        apiKey,
        appUserID: user,
        dangerousSettings: allowTestStore
          ? { forceAllowTestStoreInReleaseBuilds: true }
          : undefined,
      });
      if (!(await Purchases.isConfigured())) throw new Error("RevenueCat didn't start.");
      current = user;
    } else if (current !== user) {
      await Purchases.logIn(user);
      current = user;
    }
    if (preview && !offering) offering = await offeringNamed(preview);
  }

  async function restore(user: PurchasesUserId) {
    await logIn(user);
    const found = subscribed(await Purchases.restorePurchases());
    if (found) onBought?.();
    return found;
  }

  return {
    logIn,
    restore,
    Paywall,
  };
}

export function startPurchases({
  name,
  key,
  allowTestStore,
  previewOffering,
  development,
}: {
  name: string;
  key: string | undefined;
  allowTestStore: string | undefined;
  previewOffering: string | undefined;
  development?: { purchases: () => PhonePurchases; onBought: () => void } | undefined;
}): PhonePurchases {
  const apiKey = key?.trim();
  if (apiKey) {
    return createRevenueCatPurchases(apiKey, {
      allowTestStore: allowTestStore === "true",
      previewOffering: previewOffering?.trim() || undefined,
      onBought: development?.onBought,
    });
  }
  if (development) return development.purchases();
  throw new Error(`Set EXPO_PUBLIC_REVENUECAT_KEY when building the ${name} app for release.`);
}
