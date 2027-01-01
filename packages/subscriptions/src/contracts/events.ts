import { z } from "zod";
import { planPeriods } from "./codes.pure.ts";

export const purchaseEventSchemas = {
  purchase_started: z.object({ period: z.enum(planPeriods) }),
  purchase_completed: z.object({ period: z.enum(planPeriods), free_trial: z.boolean() }),
  purchase_failed: z.object({}),
  subscription_checked: z.object({ active: z.boolean() }),
};

export const phonePurchaseEventSchemas = {
  ...purchaseEventSchemas,
  purchases_restored: z.object({}),
};
