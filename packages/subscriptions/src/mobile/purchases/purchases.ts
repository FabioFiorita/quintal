import type { ComponentType } from "react";
import type { PurchasesUserId } from "../../client/purchases-user.ts";
import type { StorePaywallEvents } from "../store-paywall.tsx";

export type PlanPeriod = "yearly" | "monthly";

export interface PlanChoice {
  period: PlanPeriod;
  freeTrial: boolean;
}

export type PaywallEvents = StorePaywallEvents<PlanChoice>;

export interface Purchases {
  logIn(user: PurchasesUserId): Promise<void>;
  Paywall: ComponentType<PaywallEvents>;
}
