import type { ComponentType } from "react";
import type { PlanPeriod } from "../../contracts/codes.pure.ts";
import type { PurchasesUserId } from "../../client/purchases-user.ts";
import type { StorePaywallEvents, StorePaywallProps } from "../store-paywall.tsx";

export interface PlanChoice {
  period: PlanPeriod;
  freeTrial: boolean;
}

export type PaywallEvents = StorePaywallEvents<PlanChoice>;

export type PaywallProps = StorePaywallProps<PlanChoice>;

export interface Purchases {
  logIn(user: PurchasesUserId): Promise<void>;
  sync(user: PurchasesUserId): Promise<void>;
  Paywall: ComponentType<PaywallProps>;
}
