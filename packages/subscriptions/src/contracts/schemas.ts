import { accountRefusalCodes } from "@quintal/api/contracts/rules";
import { z } from "zod";
import { planPeriods, stores, subscriptionErrorCodes } from "./codes.pure.ts";

export const subscriptionSchema = z.object({
  active: z.boolean(),
  expiresAt: z.iso
    .datetime()
    .nullable()
    .describe("When the current period ends; null when inactive or when it never ends."),
});

export type Subscription = z.infer<typeof subscriptionSchema>;

export const subscriptionManagementSchema = z.object({
  store: z
    .enum(stores)
    .nullable()
    .describe("Where the current subscription was bought; null without one."),
  renews: z.boolean().describe("The current subscription renews unless the person cancels it."),
  plan: z
    .enum(planPeriods)
    .nullable()
    .describe(
      "How often the current subscription is paid for. Null without a subscription, for a purchase that never ends, or when the store doesn't say.",
    ),
  trial: z
    .boolean()
    .describe(
      "The current subscription is in its free trial: when the period ends, the first payment is taken unless the person cancels.",
    ),
  url: z
    .url()
    .nullable()
    .describe(
      "Where the person manages or cancels it: the App Store, or RevenueCat's billing portal for a web subscription (a single-use link). Null when there is nothing to manage.",
    ),
});

export type SubscriptionManagement = z.infer<typeof subscriptionManagementSchema>;

export const subscriptionCheckErrorSchema = z.object({
  error: z.enum([...accountRefusalCodes, ...subscriptionErrorCodes]),
});
