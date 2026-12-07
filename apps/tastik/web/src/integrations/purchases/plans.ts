import type { PurchasesUserId } from "@tastik/client";
import type { PlanPeriod } from "@quintal/subscriptions/contracts";

export interface Plan {
  id: string;
  period: PlanPeriod;
  price: string;
  freeTrial: boolean;
}

export type PurchaseOutcome = "bought" | "cancelled" | "continuesInBrowser";

export interface Purchases {
  plans(user: PurchasesUserId): Promise<Plan[]>;
  buy(user: PurchasesUserId, planId: string): Promise<PurchaseOutcome>;
}

export class PurchaseFailedError extends Error {
  constructor(cause: unknown) {
    super("The purchase didn't go through.", { cause });
  }
}
