import type { PurchasesUserId } from "@tastik/client";

export type PlanPeriod = "yearly" | "weekly";

export interface Plan {
  id: string;
  period: PlanPeriod;
  price: string;
  freeTrial: boolean;
}

export type PurchaseOutcome = "bought" | "cancelled";

export interface Purchases {
  plans(user: PurchasesUserId): Promise<Plan[]>;
  buy(user: PurchasesUserId, planId: string): Promise<PurchaseOutcome>;
  restore(user: PurchasesUserId): Promise<void>;
}

export class PurchaseFailedError extends Error {
  constructor(cause: unknown) {
    super("The purchase didn't go through.", { cause });
  }
}
