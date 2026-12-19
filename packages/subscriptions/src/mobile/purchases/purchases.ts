import type { ComponentType } from "react";
import type { PlanPeriod } from "../../contracts/codes.pure.ts";
import type { PurchasesUserId } from "../../client/purchases-user.ts";

export interface PlanChoice {
  period: PlanPeriod;
  freeTrial: boolean;
}

export interface PaywallEvents {
  onPurchaseStarted: (plan: PlanChoice) => void;
  onPurchaseCompleted: (plan: PlanChoice) => void;
  onPurchaseFailed: () => void;
  onPurchaseCancelled: () => void;
  onRestoreStarted: () => void;
  onRestoreCompleted: () => void;
  onNothingRestored: () => void;
  onRestoreFailed: () => void;
}

export type PaywallVariables = Readonly<Record<string, string>>;

export interface PaywallProps extends PaywallEvents {
  variables?: PaywallVariables;
}

export interface Purchases {
  logIn(user: PurchasesUserId): Promise<void>;
  restore(user: PurchasesUserId): Promise<boolean>;
  Paywall: ComponentType<PaywallProps>;
}
