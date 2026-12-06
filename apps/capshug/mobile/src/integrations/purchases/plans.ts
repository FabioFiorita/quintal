import type { PurchasesUserId } from "@capshug/client";
import type { ComponentType } from "react";

export type PlanPeriod = "yearly" | "monthly" | "weekly";

export interface PlanChoice {
  period: PlanPeriod;
  freeTrial: boolean;
}

export interface PaywallEvents {
  onPurchaseStarted: (plan: PlanChoice) => void;
  onPurchaseCompleted: (plan: PlanChoice) => void;
  onPurchaseFailed: () => void;
  onRestoreCompleted: () => void;
  onRestoreFailed: () => void;
}

export interface Purchases {
  identify(user: PurchasesUserId): Promise<void>;
  Paywall: ComponentType<PaywallEvents>;
}
