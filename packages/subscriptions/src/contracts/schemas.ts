import { z } from "zod";
import { subscriptionErrorCodes } from "./codes.pure.ts";

export const subscriptionSchema = z.object({
  active: z.boolean(),
  expiresAt: z.iso
    .datetime()
    .nullable()
    .describe("When the current period ends; null when inactive or when it never ends."),
});

export type Subscription = z.infer<typeof subscriptionSchema>;

export const subscriptionCheckErrorSchema = z.object({
  error: z.enum(["not_signed_in", ...subscriptionErrorCodes]),
});
