import { pushTokenSchema } from "@quintal/api/contracts";
import { locales } from "@quintal/i18n/locales";
import { z } from "zod";
import { pushKinds } from "../values.pure.ts";

export const registerPhoneSchema = z.object({
  pushToken: pushTokenSchema.describe(
    "A phone tells whoever signed in on it last, so a token another session registered moves here.",
  ),
  language: z.enum(locales).describe("The language of this phone's notifications."),
});

export const pushDataSchema = z.object({
  kind: z
    .enum(pushKinds)
    .describe(
      "ready is a review that waits for the person. asked and answered are the agent's words in one.",
    ),
  topicId: z.uuid(),
});

export type RegisterPhone = z.infer<typeof registerPhoneSchema>;
export type PushData = z.infer<typeof pushDataSchema>;
