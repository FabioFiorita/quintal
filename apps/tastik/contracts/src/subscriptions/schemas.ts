import { z } from "zod";

export const subscriptionErrorCodes = [
  "subscription_required",
  "subscription_check_failed",
] as const;

export type SubscriptionErrorCode = (typeof subscriptionErrorCodes)[number];

export const subscriptionSchema = z.object({
  active: z.boolean(),
  expiresAt: z.iso
    .datetime()
    .nullable()
    .describe("When the current period ends; null when inactive or when it never ends."),
});

export type Subscription = z.infer<typeof subscriptionSchema>;
