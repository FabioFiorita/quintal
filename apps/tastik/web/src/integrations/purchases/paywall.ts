import type { PurchasesUserId } from "@tastik/client";
import type { PlanPeriod } from "@quintal/subscriptions/contracts";

export interface PlanChoice {
  period: PlanPeriod;
  freeTrial: boolean;
}

export interface PaywallRequest {
  user: PurchasesUserId;
  target: HTMLElement;
  list: string;
  onPurchaseStarted: (plan: PlanChoice) => void;
  onPurchaseFailed: () => void;
}

export interface PaywallInPage {
  checkout: "inPage";
  presentPaywall(request: PaywallRequest): Promise<PlanChoice | undefined>;
}

export interface CheckoutInBrowser {
  checkout: "inBrowser";
  openCheckout(): void;
}

export type Purchases = PaywallInPage | CheckoutInBrowser;
